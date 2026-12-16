/** Les tests d'intégration visent une base séparée (atalian_test), jamais celle de développement. */
process.loadEnvFile(".env.local");
for (const k of ["DATABASE_URL_ADMIN", "DATABASE_URL_USER", "DATABASE_URL_SERVICE"]) process.env[k] = process.env[k]!.replace(/\/atalian$/, "/atalian_test");
process.env.STORAGE_DIR = ".data/storage-test";
