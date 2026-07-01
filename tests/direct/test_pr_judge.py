import json

CONTRACT = "contracts/pr_judge.py"
PR_URL = "https://github.com/acme/widget/pull/42"


def _mock_page(direct_vm):
    direct_vm.mock_web(
        r".*github\.com.*",
        {"status": 200, "body": "PR #42: adds widget. Tests included. Docs updated."},
    )


def _mock_llm(direct_vm, tests, code_quality, security, documentation):
    payload = json.dumps(
        {
            "categories": {
                "tests": tests,
                "code_quality": code_quality,
                "security": security,
                "documentation": documentation,
            },
            "reasoning": "automated review",
        }
    )
    direct_vm.mock_llm(r".*ready to merge.*", payload)


def test_all_pass_is_ready(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    _mock_page(direct_vm)
    _mock_llm(direct_vm, True, True, True, True)

    contract.judge(PR_URL)

    latest = json.loads(contract.get_latest())
    assert latest["verdict"]["ready"] is True
    assert latest["verdict"]["categories"]["tests"] is True
    assert latest["url"] == PR_URL

    stats = contract.get_stats()
    assert stats["total"] == 1
    assert stats["ready"] == 1
    assert stats["not_ready"] == 0


def test_one_fail_is_not_ready(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    _mock_page(direct_vm)
    _mock_llm(direct_vm, True, True, False, True)  # security fails

    contract.judge(PR_URL)

    latest = json.loads(contract.get_latest())
    assert latest["verdict"]["ready"] is False
    assert latest["verdict"]["categories"]["security"] is False

    stats = contract.get_stats()
    assert stats["total"] == 1
    assert stats["ready"] == 0
    assert stats["not_ready"] == 1


def test_string_verdicts_are_coerced(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    _mock_page(direct_vm)
    # LLM returns strings/ints instead of bools
    direct_vm.mock_llm(
        r".*ready to merge.*",
        json.dumps(
            {
                "categories": {
                    "tests": "pass",
                    "code_quality": "yes",
                    "security": 1,
                    "documentation": "fail",
                },
                "reasoning": "mixed types",
            }
        ),
    )

    contract.judge(PR_URL)
    latest = json.loads(contract.get_latest())
    assert latest["verdict"]["categories"]["tests"] is True
    assert latest["verdict"]["categories"]["documentation"] is False
    assert latest["verdict"]["ready"] is False


def test_rejects_non_http_url(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("pr_url must be an http(s) URL"):
        contract.judge("not-a-url")


def test_history_accumulates(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    _mock_page(direct_vm)
    _mock_llm(direct_vm, True, True, True, True)

    contract.judge(PR_URL)
    contract.judge(PR_URL + "/other")

    hist = contract.get_history(10)
    assert len(hist) == 2
    assert contract.get_stats()["total"] == 2
