.PHONY: onboard setup-hooks install db-up db-down db-wait db-status db-logs db-migrate seed seed-reset dev-backend dev-frontend dev host-up host-local host-down host-logs demo-on demo-off demo-status host-demo-on host-demo-off host-demo-status advisor-online advisor-offline advisor-status host-advisor-online host-advisor-offline host-advisor-status verify e2e protect-main

onboard:
	python3 scripts/onboard.py

setup-hooks:
	git config core.hooksPath .githooks
	chmod 755 .githooks/pre-commit .githooks/commit-msg scripts/verify.sh scripts/verify.py scripts/verify_app.py scripts/onboard.py scripts/db_ctl.py scripts/demo_login.py scripts/advisor_mode.py scripts/github/protect_main.py

install:
	uv sync --directory backend
	npm --prefix frontend install

db-up:
	python3 scripts/db_ctl.py up

db-down:
	python3 scripts/db_ctl.py down

db-wait:
	python3 scripts/db_ctl.py wait

db-status:
	python3 scripts/db_ctl.py status

db-logs:
	python3 scripts/db_ctl.py logs

db-migrate:
	python3 scripts/db_ctl.py up && uv run --directory backend alembic upgrade head

seed:
	python3 scripts/db_ctl.py up && uv run --directory backend python -m app.db.seed

seed-reset:
	python3 scripts/db_ctl.py up && uv run --directory backend python -m app.db.seed --reset

dev-backend:
	python3 scripts/db_ctl.py up && uv run --directory backend uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

dev-frontend:
	npm --prefix frontend run dev

dev:
	python3 scripts/db_ctl.py up
	@echo "Starting StratOS backend (:8000) and frontend (:5173)..."
	@(uv run --directory backend uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 & \
	  BACK_PID=$$!; \
	  trap 'kill $$BACK_PID 2>/dev/null || true' INT TERM EXIT; \
	  npm --prefix frontend run dev)

host-up:
	docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build

host-local:
	docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build db app

host-down:
	docker compose -f docker-compose.yml -f docker-compose.prod.yml down

host-logs:
	docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f --tail=100

demo-on:
	python3 scripts/demo_login.py on --target local

demo-off:
	python3 scripts/demo_login.py off --target local

demo-status:
	python3 scripts/demo_login.py status --target local

host-demo-on:
	python3 scripts/demo_login.py on --target docker

host-demo-off:
	python3 scripts/demo_login.py off --target docker

host-demo-status:
	python3 scripts/demo_login.py status --target docker

advisor-online:
	python3 scripts/advisor_mode.py online --target local

advisor-offline:
	python3 scripts/advisor_mode.py offline --target local

advisor-status:
	python3 scripts/advisor_mode.py status --target local

host-advisor-online:
	python3 scripts/advisor_mode.py online --target docker

host-advisor-offline:
	python3 scripts/advisor_mode.py offline --target docker

host-advisor-status:
	python3 scripts/advisor_mode.py status --target docker

verify:
	python3 scripts/verify.py

e2e:
	python3 scripts/db_ctl.py up
	uv run --directory backend python -m app.db.seed --reset
	npm --prefix frontend run e2e

protect-main:
	python3 scripts/github/protect_main.py
