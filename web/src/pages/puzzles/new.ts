import type { APIRoute } from "astro";

/** The stable entry point for building a puzzle. */
export const GET: APIRoute = ({ redirect }) => redirect("/puzzles/build", 303);
