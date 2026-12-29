'use client';

import { useEffect, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { SubmitButton, type SubmitStatus } from '@/components/tuls/SubmitButton';
import { phoneFromInput } from '@/lib/phone';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { LIMITS } from '@/lib/limits';
import { emailContactMessage } from '@/lib/contact-emails';
import { db } from '@/firebaseConfig';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

export function ContactForm() {
    const { toast } = useToast();
    const [status, setStatus] = useState<SubmitStatus>('idle');

    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [message, setMessage] = useState('');

    // the result stays on the button for a moment, then it is ready again
    useEffect(() => {
        if (status !== 'done' && status !== 'error') return;
        const id = setTimeout(() => setStatus('idle'), 2500);
        return () => clearTimeout(id);
    }, [status]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (status === 'busy') return;
        setStatus('busy');

        try {
            const messagesCollectionRef = collection(db, 'contact_messages');

            const saved = await addDoc(messagesCollectionRef, {
                name: name,
                email: email,
                phone: phone,
                message: message,
                status: 'unread', 
                createdAt: serverTimestamp(), 
            });

            // the message is already saved: a failed alert must not look like a failed message
            emailContactMessage(saved.id).catch((emailErr) => {
                console.warn('[EMAIL WARNING] Failed to send contact message alert:', emailErr);
            });

            toast({
                title: 'Message Sent!',
                description: "Thanks for reaching out. We'll get back to you soon.",
                className: 'bg-accent text-accent-foreground',
            });
            
            setName('');
            setEmail('');
            setPhone('');
            setMessage('');
            setStatus('done');

        } catch (error) {
            console.error("Error sending message:", error);
            toast({
                title: 'Something went wrong.',
                description: 'Please try sending your message again.',
                variant: 'destructive',
            });
            setStatus('error');
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input 
                    id="name" 
                    maxLength={LIMITS.name}
                    required 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />
            </div>
            <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input 
                    id="email" 
                    maxLength={LIMITS.email}
                    type="email" 
                    required 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                />
            </div>
            <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input 
                    id="phone" 
                    maxLength={LIMITS.phone}
                    type="tel" 
                    required 
                    value={phone} 
                    onChange={(e) => setPhone(phoneFromInput(e.target))} 
                />
            </div>
            <div className="space-y-2">
                <Label htmlFor="message">Message</Label>
                <Textarea 
                    id="message" 
                    maxLength={LIMITS.message}
                    required 
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                />
            </div>
            <SubmitButton status={status} label="Send Message" doneLabel="Message sent" />
        </form>
    );
}