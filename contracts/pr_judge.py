# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }

from genlayer import *

import json


# --- error taxonomy: validators compare error *class*, not raw message ---
ERROR_EXPECTED = "[EXPECTED]"   # business logic (deterministic) — exact match
ERROR_EXTERNAL = "[EXTERNAL]"   # external 4xx (deterministic) — exact match
ERROR_TRANSIENT = "[TRANSIENT]"  # network/5xx (non-deterministic) — agree if both transient
ERROR_LLM = "[LLM_ERROR]"       # LLM misbehavior — always disagree, force rotation

# the four review dimensions the tribunal inspects
CATEGORIES = ("tests", "code_quality", "security", "documentation")


def _parse_json(text: str) -> dict:
    """Clean LLM JSON: strip wrapping prose, drop trailing commas."""
    import re

    if not isinstance(text, str):
        raise gl.vm.UserError(f"{ERROR_LLM} LLM returned non-string: {type(text)}")
    first = text.find("{")
    last = text.rfind("}")
    if first == -1 or last == -1:
        raise gl.vm.UserError(f"{ERROR_LLM} No JSON object in LLM output")
    body = text[first : last + 1]
    body = re.sub(r",(?!\s*?[\{\[\"\'\w])", "", body)
    try:
        obj = json.loads(body)
    except Exception:
        raise gl.vm.UserError(f"{ERROR_LLM} Unparseable JSON from LLM")
    if not isinstance(obj, dict):
        raise gl.vm.UserError(f"{ERROR_LLM} LLM JSON was not an object")
    return obj


def _coerce_bool(value: object) -> bool:
    """LLMs return true/false, 'pass'/'fail', 'yes'/'no', 1/0 — normalize hard."""
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return value >= 1
    s = str(value).strip().lower()
    return s in ("true", "pass", "passed", "yes", "y", "ok", "1", "ready")


def _normalize_verdict(raw: str) -> str:
    """Reduce the noisy LLM answer to a small, stable, comparable shape.

    Agreement key = the five booleans (ready + 4 categories). Reasoning rides
    along but is never the thing validators must match.
    """
    obj = _parse_json(raw)
    cats = obj.get("categories")
    if not isinstance(cats, dict):
        cats = obj  # allow a flat shape too

    categories = {c: _coerce_bool(cats.get(c)) for c in CATEGORIES}
    ready = all(categories.values())
    reasoning = str(obj.get("reasoning", ""))[:400]

    return json.dumps(
        {"ready": ready, "categories": categories, "reasoning": reasoning},
        sort_keys=True,
    )


def _comparable(verdict_json: str) -> dict:
    """Extract only the fields validators must agree on."""
    obj = json.loads(verdict_json)
    return {"ready": obj["ready"], "categories": obj["categories"]}


class PRJudge(gl.Contract):
    # --- storage (typed, persisted on-chain) ---
    owner: Address
    total: u256
    ready_count: u256
    # each entry is a JSON string: {url, verdict, judge, ts}
    history: DynArray[str]

    def __init__(self) -> None:
        self.owner = gl.message.sender_address
        self.total = u256(0)
        self.ready_count = u256(0)

    # --- reads: free, deterministic, no nondet ---
    @gl.public.view
    def get_latest(self) -> str:
        n = len(self.history)
        return self.history[n - 1] if n else ""

    @gl.public.view
    def get_history(self, limit: int) -> list[str]:
        n = len(self.history)
        take = n if limit <= 0 or limit > n else limit
        return [self.history[n - take + i] for i in range(take)]

    @gl.public.view
    def get_stats(self) -> dict:
        return {
            "total": int(self.total),
            "ready": int(self.ready_count),
            "not_ready": int(self.total) - int(self.ready_count),
        }

    # --- write: the consensus-critical judgment ---
    @gl.public.write
    def judge(self, pr_url: str) -> None:
        if not pr_url.startswith("http"):
            raise gl.vm.UserError(f"{ERROR_EXPECTED} pr_url must be an http(s) URL")

        verdict = self._adjudicate(pr_url)

        obj = json.loads(verdict)
        record = json.dumps(
            {
                "url": pr_url,
                "verdict": obj,
                "judge": gl.message.sender_address.as_hex,
            },
            sort_keys=True,
        )
        self.history.append(record)
        self.total = u256(int(self.total) + 1)
        if obj["ready"]:
            self.ready_count = u256(int(self.ready_count) + 1)

    # --- Optimistic Democracy: leader proposes, validators re-run ---
    def _adjudicate(self, pr_url: str) -> str:
        prompt_template = (
            "You are a strict senior reviewer judging whether a GitHub pull "
            "request is ready to merge. Inspect the PR page across FOUR "
            "dimensions and mark each pass (true) or fail (false):\n"
            "- tests: are automated tests present, passing, and cover the change?\n"
            "- code_quality: is the code clean, reviewed, and free of obvious defects?\n"
            "- security: no secrets, injection, or unsafe changes introduced?\n"
            "- documentation: are docs / description / comments adequate?\n\n"
            "PR PAGE CONTENT:\n{page}\n\n"
            'Respond with ONLY compact JSON: {{"categories": {{"tests": bool, '
            '"code_quality": bool, "security": bool, "documentation": bool}}, '
            '"reasoning": "<=2 sentences"}}'
        )

        def leader_fn() -> str:
            res = gl.nondet.web.render(pr_url, mode="text")
            page = res if isinstance(res, str) else str(res)
            page = page[:12000]
            raw = gl.nondet.exec_prompt(
                prompt_template.format(page=page), response_format="json"
            )
            text = raw if isinstance(raw, str) else json.dumps(raw)
            return _normalize_verdict(text)

        def validator_fn(leaders_res: gl.vm.Result) -> bool:
            if not isinstance(leaders_res, gl.vm.Return):
                return _handle_leader_error(leaders_res, leader_fn)
            try:
                mine = leader_fn()
            except gl.vm.UserError:
                # I failed where the leader succeeded — disagree.
                return False
            return _comparable(mine) == _comparable(leaders_res.calldata)

        return gl.vm.run_nondet_unsafe(leader_fn, validator_fn)


def _handle_leader_error(leaders_res, leader_fn) -> bool:
    leader_msg = getattr(leaders_res, "message", "") or ""
    try:
        leader_fn()
        return False  # leader errored, I succeeded — disagree
    except gl.vm.UserError as e:
        my_msg = getattr(e, "message", "") or str(e)
        if my_msg.startswith(ERROR_EXPECTED) or my_msg.startswith(ERROR_EXTERNAL):
            return my_msg == leader_msg
        if my_msg.startswith(ERROR_TRANSIENT) and leader_msg.startswith(ERROR_TRANSIENT):
            return True
        return False
    except Exception:
        return False
