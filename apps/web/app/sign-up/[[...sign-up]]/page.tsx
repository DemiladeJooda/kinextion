import { SignUp } from "@clerk/nextjs";
import { AuthFrame } from "@/components/navigation/AuthFrame";

export default function SignUpPage() {
  return (
    <AuthFrame>
      <SignUp />
    </AuthFrame>
  );
}
