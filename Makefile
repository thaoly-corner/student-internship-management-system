SHELL := /bin/bash
.DEFAULT_GOAL := help

.PHONY: help db-up db-down db-status install backend frontend dev seed test test-backend test-frontend lint build e2e

help: ## Hiển thị các lệnh thường dùng
	@awk 'BEGIN {FS = ":.*## "; print "Lệnh sử dụng: make <lệnh>\n"} /^[a-zA-Z0-9_-]+:.*## / {printf "  %-16s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

db-up: ## Khởi động PostgreSQL bằng Docker Compose
	docker compose up -d db

db-down: ## Dừng PostgreSQL (giữ lại volume dữ liệu)
	docker compose stop db

db-status: ## Xem trạng thái container database
	docker compose ps db

install: ## Cài dependency frontend (npm ci tạo lại node_modules)
	cd frontend && npm ci

backend: ## Chạy backend, tự nạp .env nếu có
	@set -a; if [ -f .env ]; then . ./.env; fi; set +a; cd backend && ./mvnw spring-boot:run

frontend: ## Chạy frontend Vite
	cd frontend && npm run dev

dev: ## Chạy backend và frontend cùng lúc (Ctrl+C để dừng cả hai)
	@set -a; if [ -f .env ]; then . ./.env; fi; set +a; \
	(cd backend && exec ./mvnw spring-boot:run) & api_pid=$$!; \
	(cd frontend && exec npm run dev) & web_pid=$$!; \
	trap 'kill "$$api_pid" "$$web_pid" 2>/dev/null || true' EXIT; \
	trap 'exit 130' INT; trap 'exit 143' TERM; \
	wait -n "$$api_pid" "$$web_pid"

seed: ## XÓA schema database được cấu hình và nạp lại dữ liệu mẫu
	@printf '%s\n' 'Lưu ý: seed đặt lại schema của database trong DB_URL.'
	@set -a; if [ -f .env ]; then . ./.env; fi; set +a; cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=seed

test: test-backend test-frontend ## Chạy test backend và frontend

test-backend: ## Chạy backend verify (cần Docker/Testcontainers)
	cd backend && ./mvnw verify

test-frontend: ## Chạy frontend unit test
	cd frontend && npm test

lint: ## Kiểm tra lint frontend
	cd frontend && npm run lint

build: ## Build frontend
	cd frontend && npm run build

e2e: ## Chạy Playwright (cần backend, frontend, seed, Chrome và Edge)
	@set -a; if [ -f .env ]; then . ./.env; fi; set +a; cd frontend && npm run test:e2e
