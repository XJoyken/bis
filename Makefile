.PHONY: onboard setup-hooks install seed seed-reset dev-backend dev-frontend dev verify e2e protect-main

onboard:
	python3 scripts/onboard.py

setup-hooks:
	git config core.hooksPath .githooks
	chmod 755 .githooks/pre-commit .githooks/commit-msg scripts/verify.sh scripts/verify.py scripts/verify_app.py scripts/onboard.py scripts/github/protect_main.py

install:
	uv sync --directory backend
	npm --prefix frontend install

seed:
	uv run --directory backend python -m app.db.seed

seed-reset:
	uv run --directory backend python -m app.db.seed --reset

dev-backend:
	uv run --directory backend uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

dev-frontend:
	npm --prefix frontend run dev

dev:
	@echo "Starting StratOS backend (:8000) and frontend (:5173)..."
	@(uv run --directory backend uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 & \
	  BACK_PID=$$!; \
	  trap 'kill $$BACK_PID 2>/dev/null || true' INT TERM EXIT; \
	  npm --prefix frontend run dev)

verify:
	python3 scripts/verify.py

e2e:
	uv run --directory backend python -m app.db.seed --reset
	npm --prefix frontend run e2e

protect-main:
	python3 scripts/github/protect_main.py
