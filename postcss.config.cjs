// Tailwind, then the island fixes: <lh-island>/<lh-slot> wrappers
// (display: contents) between siblings would break `+`/`~` selectors.
module.exports = {
  plugins: [require("@tailwindcss/postcss"), require("./src/lh/postcss/islands-siblings.cjs")],
};
