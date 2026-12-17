"""Exercise deployment decisions with temporary files and simulated Docker and curl."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import release


class ReleaseTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.addCleanup(os.chdir, os.getcwd())
        os.chdir(folder.name)
        for suffix, tag in [("", "old"), (".next", "new")]:
            Path(f"release{suffix}.env").write_text(f"IMAGE_TAG={tag}\nAPP_HOST={tag}.test\n")
            Path(f"compose{suffix}.yaml").write_text(tag)
        self.docker = self.enterContext(patch("subprocess.run"))
        self.curl = self.enterContext(patch("subprocess.check_output", return_value="200"))
        self.enterContext(patch.dict(os.environ, IMAGE_TAG="new", APP_HOST="new.test"))

    def assert_restored(self):
        self.assertIn("release.env", self.docker.call_args.args[0])
        self.assertNotIn("IMAGE_TAG", self.docker.call_args.kwargs["env"])
        self.assertIn("https://old.test/", self.curl.call_args.args[0])
        self.assertEqual(Path("compose.yaml").read_text(), "old")

    def test_confirm_only_after_public_checks(self):
        release.deploy()
        self.assertEqual(Path("compose.yaml").read_text(), "old")
        release.finish("confirm", "new")
        self.assertEqual(Path("compose.yaml").read_text(), "new")
        self.assertEqual(release.setting("release.env", "IMAGE_TAG"), "new")

    def test_startup_failure(self):
        self.docker.side_effect = [subprocess.CalledProcessError(1, "docker"), None]
        with self.assertRaises(subprocess.CalledProcessError):
            release.deploy()
        self.assert_restored()

    def test_bad_homepage(self):
        self.curl.side_effect = ["200", "302", "200", "200"]
        with self.assertRaisesRegex(RuntimeError, "302"):
            release.deploy()
        self.assert_restored()

    def test_public_failure(self):
        release.deploy()
        release.finish("rollback", "new")
        self.assert_restored()

    def test_first_release_failure(self):
        Path("compose.yaml").unlink()
        Path("release.env").unlink()
        self.curl.return_value = "503"
        with self.assertRaisesRegex(RuntimeError, "No previous"):
            release.deploy()
        self.assertEqual(self.docker.call_count, 1)

    def test_stale_command(self):
        with self.assertRaisesRegex(RuntimeError, "Candidate changed"):
            release.finish("rollback", "another")
        self.docker.assert_not_called()

    def test_recovery_failure_is_visible(self):
        self.curl.side_effect = ["502", "503"]
        with self.assertRaisesRegex(RuntimeError, "503"):
            release.deploy()
        self.assertEqual(Path("compose.yaml").read_text(), "old")


if __name__ == "__main__":
    unittest.main()
