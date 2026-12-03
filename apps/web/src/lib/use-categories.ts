"use client";

import { useEffect, useState } from "react";
import { api } from "./api";
import type { Category } from "./worker-types";

// Loads the service categories once (GET /categories, public).
export function useCategories() {
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get<Category[]>("/categories")
      .then(({ data }) => !cancelled && setCategories(data))
      .catch((err: unknown) => {
        console.error("[categories] Could not load:", err);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { categories, failed };
}
