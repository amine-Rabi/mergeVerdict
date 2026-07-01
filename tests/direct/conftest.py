"""Test session setup.

Windows workaround: the gltest direct harness rebinds stdin to a temp file via
os.dup2() and then immediately os.unlink()s it. On POSIX, unlinking an open file
is fine; on Windows the open handle keeps the file locked and unlink raises
PermissionError (WinError 32). We tolerate exactly that case so the (POSIX-only)
harness runs on Windows; the OS reclaims the temp files afterward.
"""

import os
import sys

if sys.platform.startswith("win"):
    _orig_unlink = os.unlink

    def _tolerant_unlink(path, *args, **kwargs):
        try:
            return _orig_unlink(path, *args, **kwargs)
        except PermissionError:
            # File still bound to a live fd (stdin). Leave it for OS temp cleanup.
            return None

    os.unlink = _tolerant_unlink
