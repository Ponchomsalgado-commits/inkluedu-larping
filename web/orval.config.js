export default {
  inkluedu: {
    input: '../backend/openapi.json',
    output: {
      target: './src/api/generado.ts',
      client: 'axios-functions',
      override: {
        mutator: { path: './src/services/orvalMutator.js', name: 'apiRequest' },
      },
    },
  },
};
