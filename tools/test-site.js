/* The checks of the sources and of the built site (check-site.js), run together with the tests of the code. */
process.argv[2] = "dist";
await import("./check-site.js");
