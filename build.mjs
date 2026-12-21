import {build} from "esbuild";

// Сборка для защиты. В DevTools доступны все исходные модули.
await build({
    entryPoints: ["script.js"],
    outfile: "app.dev.js",
    bundle: true,
    sourcemap: "linked",
    sourcesContent: true,
    target: "es2020",
    minify: false,
    legalComments: "inline",
    define: {
        "process.env.NODE_ENV": '"development"',
        __VUE_OPTIONS_API__: "true",
        __VUE_PROD_DEVTOOLS__: "false",
        __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false",
        __VUE_I18N_LEGACY_API__: "false"
    }
});
