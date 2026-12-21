// https://docs.expo.dev/guides/using-eslint/
module.exports = {
  extends: "expo",
  ignorePatterns: ["/dist/*", "/node_modules/*", "/.expo/*", "/novo_logo/*"],
  rules: {
    // Regras do React Compiler (eslint-config-expo 58) que apontam padrões que já funcionavam —
    // aviso até migrarmos esses efeitos/refs; não são bugs em runtime.
    "react-hooks/set-state-in-effect": "warn",
    "react-hooks/refs": "warn",
    "react-hooks/globals": "warn",
    // O tsc já valida `Notifications.AndroidImportance`; o plugin não enxerga o enum re-exportado.
    "import/namespace": "off",
  },
};
