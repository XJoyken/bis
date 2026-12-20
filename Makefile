.PHONY: onboard setup-hooks verify protect-main

onboard:
	python3 scripts/onboard.py

setup-hooks:
	git config core.hooksPath .githooks
	chmod 755 .githooks/pre-commit .githooks/commit-msg scripts/verify.sh scripts/verify.py scripts/onboard.py scripts/github/protect_main.py

verify:
	python3 scripts/verify.py

protect-main:
	python3 scripts/github/protect_main.py
