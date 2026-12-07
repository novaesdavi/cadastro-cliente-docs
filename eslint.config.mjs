import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// NFR4.9: texto digitado é sempre mostrado como texto. Inserir HTML cru é proibido.
const proibicaoDeHtmlCru = [
  {
    selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
    message: 'HTML cru é proibido (NFR4.9).',
  },
  {
    selector: "Property[key.name='dangerouslySetInnerHTML']",
    message: 'HTML cru é proibido (NFR4.9).',
  },
  {
    selector: 'MemberExpression[property.name=/^(innerHTML|outerHTML|insertAdjacentHTML)$/]',
    message: 'HTML cru é proibido (NFR4.9).',
  },
  {
    selector: "CallExpression[callee.object.name='document'][callee.property.name='write']",
    message: 'HTML cru é proibido (NFR4.9).',
  },
];

export default tseslint.config(
  {
    ignores: [
      'aidlc/**',
      '.aidlc/**',
      '.claude/**',
      '.devin/**',
      '.github/**',
      '.vscode/**',
      'graphify-out/**',
      'docs/**',
      '**/node_modules/**',
      '**/dist/**',
      'coverage/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx,mjs,js}'],
    languageOptions: {
      globals: { ...globals.node },
    },
    rules: {
      'no-restricted-syntax': ['error', ...proibicaoDeHtmlCru],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['apps/interfaces/src/web/**/*.{ts,tsx}', 'apps/interfaces/test/web/**/*.{ts,tsx}'],
    languageOptions: {
      globals: { ...globals.browser },
    },
  },
);
