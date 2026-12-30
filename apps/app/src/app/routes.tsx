import { Navigate, type RouteObject } from "react-router";
import { AuthLayout } from "@/features/auth/auth-layout";
import { ConfirmAccountPage } from "@/features/auth/confirm-account/confirm-account-page";
import { ForgotPasswordPage } from "@/features/auth/forgot-password/forgot-password-page";
import { ResetPasswordPage } from "@/features/auth/reset-password/reset-password-page";
import { SignInPage } from "@/features/auth/sign-in/sign-in-page";
import { SignUpPage } from "@/features/auth/sign-up/sign-up-page";
import { ConversationPage } from "@/features/chat/conversation-page";
import { NewChatPage } from "@/features/chat/new-chat-page";
import { AppLayout } from "./app-layout";
import { NotFoundPage, PrivateNotFoundPage } from "./not-found-page";

/**
 * Public pages live under /auth/*; private pages live under /app/*, behind the
 * session check in AppLayout (no session → /auth/sign-in). Signed-in people opening /auth/*
 * go to /app (see AuthLayout). The root opens the home.
 */
export const routes: RouteObject[] = [
  { path: "/", element: <Navigate to="/app" replace /> },
  {
    path: "/auth",
    element: <AuthLayout />,
    children: [
      { index: true, element: <Navigate to="/auth/sign-up" replace /> },
      { path: "sign-in", element: <SignInPage /> },
      { path: "sign-up", element: <SignUpPage /> },
      { path: "confirm-account", element: <ConfirmAccountPage /> },
      { path: "forgot-password", element: <ForgotPasswordPage /> },
      { path: "reset-password", element: <ResetPasswordPage /> },
    ],
  },
  {
    path: "/app",
    element: <AppLayout />,
    children: [
      { index: true, element: <NewChatPage /> },
      { path: "chats/:conversationId", element: <ConversationPage /> },
      { path: "*", element: <PrivateNotFoundPage /> },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
];
