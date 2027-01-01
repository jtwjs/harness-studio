import {
  type RegisteredRouter,
  type ToOptions,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";

type RouterLink = ToOptions<
  RegisteredRouter,
  string,
  keyof RegisteredRouter["routesByPath"]
>;

export const useRouterLinks = () => {
  const navigate = useNavigate();
  const router = useRouter();

  return {
    linkHrefOf: (link: RouterLink) => router.buildLocation(link).href,
    openLink: (link: RouterLink) => void navigate(link),
  };
};
