import { defineConfig } from '@playwright/test';
/* E2E_PORT يسمح بتشغيل ملفات الاختبار بالتوازي، كلٌّ على خادمه. */
const port = Number(process.env.E2E_PORT ?? 3100);
export default defineConfig({ testDir: 'tests/e2e', outputDir: `test-results/${port}`, timeout: 100_000, expect: { timeout: 9000 }, workers: 3, fullyParallel: true, retries: 0, reporter: [['list'], ['json', { outputFile: `test-results-json/e2e-${port}.json` }]], use: { baseURL: `http://localhost:${port}`, locale: 'ar-SA', actionTimeout: 9000, launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } }, webServer: { command: 'npx tsx tests/e2e/server.ts', url: `http://localhost:${port}/api/health`, reuseExistingServer: false } });
