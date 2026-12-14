.PHONY: install run test build

install:
	npm install

run: install
	npm run dev

test: install
	npm test

build: install
	npm run build
