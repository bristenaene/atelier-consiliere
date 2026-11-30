import js from '@eslint/js';
import globals from 'globals';

export default [
    { ignores: ['node_modules/', 'playwright-report/', 'test-results/'] },
    js.configs.recommended,
    // Backend (Node.js, module ES): server, utilitare, teste unitare, de integrare și UI
    {
        files: ['**/*.js'],
        languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: globals.node }
    },
    // Frontend (scripturi de browser servite de Nginx)
    {
        files: ['public/**/*.js'],
        languageOptions: { sourceType: 'script', globals: globals.browser }
    },
    // lib.js se exportă și pentru testele din Node (module.exports)
    {
        files: ['public/lib.js'],
        languageOptions: { globals: { module: 'readonly' } }
    }
];
