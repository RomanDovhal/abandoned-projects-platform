import { afterEach, expect, it, vi } from "vitest";
import { filterRepos, generateProjectCard, listMyRepos } from "@/features/project-import/api";
import type { components } from "@/types/api";

const repo = { fullName: "ola/zapisy", description: "Kalendarz wizyt" };

afterEach(() => vi.unstubAllGlobals());

it("filters by full name or description and keeps repos without a description for an empty query", () => {
  const other = { fullName: "ola/inne", description: null };
  expect(filterRepos([repo, other], " ZAPISY ")).toEqual([repo]);
  expect(filterRepos([repo, other], "kalendarz")).toEqual([repo]);
  expect(filterRepos([repo, other], "brak")).toEqual([]);
  expect(filterRepos([repo, other], "")).toEqual([repo, other]);
});

it("loads the author's repos from the contract endpoint", async () => {
  const data = { repos: [] } satisfies components["schemas"]["RepoListResponse"];
  const expired = new Response(null, { status: 401 });
  const fetch = vi.fn().mockResolvedValueOnce(expired).mockResolvedValueOnce(Response.json(data));
  vi.stubGlobal("fetch", fetch);
  const { signal } = new AbortController();
  await expect(listMyRepos(signal)).resolves.toEqual({ status: "unauthorized" });
  await expect(listMyRepos(signal)).resolves.toEqual({ status: "success", data });
  expect(fetch).toHaveBeenCalledWith("/api/repos", { signal, cache: "no-store" });
});

it("sends the selected repo, permits retry, and returns the full draft", async () => {
  const data: components["schemas"]["GeneratedProjectCard"] = {
    repoFullName: repo.fullName,
    repoUrl: "https://github.com/ola/zapisy",
    title: "Terminarz",
    summary: "Prosty kalendarz wizyt.",
    tags: ["zapisy"],
    subcategories: ["rezerwacje-wizyt"],
    audiences: [],
    repoLicence: "MIT",
    github: { ownerLogin: "ola", stars: 3, language: "TypeScript", topics: [], pushedAt: null },
    stack: ["TypeScript"],
    readiness: "MVP",
    whatWorks: ["Dodawanie wizyt"],
    whatMissing: ["Przypomnienia"],
    linkedinText: "Udostępniam terminarz.",
    suggestedLicence: "MIT",
    suggestedMode: "USE",
  };
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new TypeError())
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValue(Response.json(data));
  vi.stubGlobal("fetch", fetch);
  const { signal } = new AbortController();
  const generate = () => generateProjectCard(repo.fullName, signal);
  await expect(generate()).resolves.toEqual({ status: "error" });
  await expect(generate()).resolves.toEqual({ status: "error" });
  await expect(generate()).resolves.toEqual({ status: "success", data });
  expect(fetch).toHaveBeenLastCalledWith("/api/projects/generate-card", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ repoFullName: repo.fullName }),
    signal,
  });
});
