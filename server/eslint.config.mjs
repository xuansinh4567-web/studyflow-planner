import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts'],
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['src/contracts/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../domain/*', '../config/*', '../repos/*', '../services/*', '../routes/*'],
              message: 'Layer violation: contracts/ must not depend on inner layers.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../config/*', '../repos/*', '../services/*', '../routes/*', 'node:*'],
              message:
                'Layer violation: domain/ must remain pure and import only from contracts/.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/routes/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../repos/*', '../config/*'],
              message:
                'Layer violation: routes/ must not import repos/ or config/ directly. Route through services/ instead.',
            },
          ],
        },
      ],
    },
  }
);
