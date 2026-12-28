import { describe, expect, it } from "vitest";
import { FolderInput, FolderUpdate, InstagramAccount } from "./portfolio";

describe("InstagramAccount", () => {
  it("takes a link the way people paste it", () => {
    for (const v of [
      "https://www.instagram.com/Kenvue.AZ/",
      "https://instagram.com/kenvue.az?igsh=abc",
      "instagram.com/kenvue.az",
      "www.instagram.com/kenvue.az/",
      "@kenvue.az",
      " kenvue.az ",
    ])
      expect(InstagramAccount.parse(v)).toBe("kenvue.az");
  });
  it("refuses a Reel link and other sites", () => {
    for (const v of ["https://www.instagram.com/reel/DgBQriHgRoa/", "instagram.com/p/abcdef/"])
      expect(InstagramAccount.safeParse(v).error?.issues[0].message).toBe("validation.brandAccount");
    expect(InstagramAccount.safeParse("https://kenvue.com/az").success).toBe(false);
    expect(InstagramAccount.safeParse("").error?.issues[0].message).toBe("validation.required");
  });
});

describe("folders", () => {
  it("needs a name, clears an empty description and drops repeated videos", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    expect(FolderInput.safeParse({ name: "  " }).success).toBe(false);
    expect(FolderInput.parse({ name: " Gözəllik ", description: " ", item_ids: [id, id] })).toEqual({
      name: "Gözəllik",
      description: null,
      item_ids: [id],
    });
    expect(FolderUpdate.parse({ item_ids: [] })).toEqual({ item_ids: [] });
  });
  it("keeps the names and links of the folders that fill themselves free", () => {
    for (const name of [
      "Hamısı",
      "Bütün videolar",
      " bütün - videolar! ",
      "Əməkdaşlıqlar",
      "ƏMƏKDAŞLIQLAR",
    ]) {
      expect(FolderInput.safeParse({ name }).error?.issues[0].message).toBe("validation.folderName");
      expect(FolderUpdate.safeParse({ name }).success).toBe(false);
    }
    expect(FolderInput.safeParse({ name: "Bütün videolar 2" }).success).toBe(true);
  });
});
