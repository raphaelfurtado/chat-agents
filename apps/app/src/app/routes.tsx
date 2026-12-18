import { Navigate, type RouteObject } from "react-router";
import { AuthLayout } from "@/features/auth/auth-layout";
import { ForgotPasswordPage } from "@/features/auth/forgot-password/forgot-password-page";
import { SignUpPage } from "@/features/auth/sign-up/sign-up-page";
import { NotFoundPage } from "./not-found-page";

/**
 * Public pages live under /auth/*; private pages will live under /app/* (spec 002).
 * Until the private area exists, the root sends people to sign up.
 */
export const routes: RouteObject[] = [
  { path: "/", element: <Navigate to="/auth/sign-up" replace /> },
  {
    path: "/auth",
    element: <AuthLayout />,
    children: [
      { index: true, element: <Navigate to="/auth/sign-up" replace /> },
      { path: "sign-up", element: <SignUpPage /> },
      { path: "forgot-password", element: <ForgotPasswordPage /> },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
];
