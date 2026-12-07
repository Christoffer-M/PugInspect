import { expect, test } from "vitest";
import { requestOrigin } from "./requestOrigin.js";

test("reads Cloudflare's country and the primary browser language", () => {
  expect(requestOrigin({ "cf-ipcountry": "SG", "accept-language": "zh-CN,zh;q=0.9,en;q=0.8" })).toEqual({
    country: "SG",
    language: "zh",
  });
  expect(requestOrigin({ "accept-language": "EN-us" })).toEqual({ country: undefined, language: "en" });
  expect(requestOrigin({ "accept-language": "da;q=1" })).toEqual({ country: undefined, language: "da" });
});

test("keeps Cloudflare's unknown and Tor markers", () => {
  expect(requestOrigin({ "cf-ipcountry": "XX" }).country).toBe("XX");
  expect(requestOrigin({ "cf-ipcountry": "T1" }).country).toBe("T1");
});

test("drops anything that isn't a country code or language tag", () => {
  expect(requestOrigin({})).toEqual({ country: undefined, language: undefined });
  expect(requestOrigin({ "cf-ipcountry": "sg", "accept-language": "*" })).toEqual({
    country: undefined,
    language: undefined,
  });
  expect(requestOrigin({ "cf-ipcountry": "<script>", "accept-language": "x".repeat(200) })).toEqual({
    country: undefined,
    language: undefined,
  });
});
