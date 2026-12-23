import { config } from "../../config";

/** Head meta for every /forever route: keeps it out of search until launch. */
export const foreverRobots = config.foreverListed ? [] : [{ name: "robots", content: "noindex" }];
