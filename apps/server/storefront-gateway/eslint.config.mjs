import baseConfig from '../../../eslint.config.mjs';

export default [
  ...baseConfig,
  {
    files: ['**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@ubfb-workspace/contracts/admin-api',
              message: 'Use @ubfb-workspace/contracts/storefront-api: each side only talks to its own gateway API.',
            },
          ],
        },
      ],
    },
  },
];
