import { SignIn } from "@clerk/nextjs";
import { AuthFrame } from "@/components/navigation/AuthFrame";

export default function SignInPage() {
  return (
    <AuthFrame>
      <SignIn />
    </AuthFrame>
  );
}
