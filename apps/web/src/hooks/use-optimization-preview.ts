import { createPreview, previewQuery } from "@/api/optimizations";
import { paths } from "@/routes/paths";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";

export function useOptimizationPreview() {
  const client = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: createPreview,
    onSuccess(preview) {
      client.setQueryData(previewQuery(preview.id).queryKey, preview);
      void navigate(paths.preview(preview.id));
      window.scrollTo(0, 0);
    },
  });
}
