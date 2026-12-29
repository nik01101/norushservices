'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { AdminPanel } from '@/components/admin/AdminPanel';
import { Button } from '@/components/ui/button';
import { db, auth } from '@/firebaseConfig';
import { useToast } from '@/hooks/use-toast';

export default function AdminDashboard() {
  const router = useRouter();
  const { toast } = useToast();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [accessProblem, setAccessProblem] = useState<'not-admin' | 'error' | null>(null);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.replace('/admin/login');
        return;
      }
      setCurrentUser(user);
      // firestore.rules only gives data to users listed in /admins
      try {
        const adminDoc = await getDoc(doc(db, 'admins', user.uid));
        setAccessProblem(adminDoc.exists() ? null : 'not-admin');
      } catch (err) {
        console.error("Admin check error:", err);
        setAccessProblem('error');
      }
      setIsAuthChecking(false);
    });
    return () => unsubscribeAuth();
  }, [router]);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      router.push('/admin/login');
      toast({ title: 'Signed out successfully' });
    } catch (err) {
      console.error("Sign out error:", err);
    }
  };

  if (isAuthChecking || !currentUser) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-muted/40 gap-4">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-muted-foreground text-sm font-medium">Verifying administrator session...</p>
      </div>
    );
  }

  if (accessProblem) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-muted/40 gap-4 px-4 text-center">
        <h1 className="text-2xl font-bold">
          {accessProblem === 'not-admin' ? 'This account is not an administrator' : "We couldn't check your access"}
        </h1>
        <p className="text-muted-foreground text-sm">
          {accessProblem === 'not-admin'
            ? 'An administrator can add this user ID to the "admins" collection in Firebase:'
            : 'Check your connection and reload the page.'}
        </p>
        {accessProblem === 'not-admin' && <code className="break-all rounded bg-muted px-3 py-2 text-sm">{currentUser?.uid}</code>}
        <Button variant="outline" onClick={handleSignOut}>Sign out</Button>
      </div>
    );
  }

  return (
    <Suspense>
      <AdminPanel user={currentUser} onSignOut={handleSignOut} />
    </Suspense>
  );
}
