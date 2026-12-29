
import type { Metadata } from 'next';
import { ContactForm } from '@/components/ContactForm';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Mail, MessageSquare, Phone } from 'lucide-react';
import { CALL_HREF, EMAIL, PHONE, TEXT_HREF } from '@/lib/contact';

export const metadata: Metadata = {
  title: 'Contact Us',
  description: 'Get in touch with No Rush. Call (929) 637-2276 or send an inquiry for furniture assembly, mounting, and moving in NYC.',
};

const CONTACT_WAYS = [
  { title: 'Call Us', detail: PHONE, href: CALL_HREF, icon: Phone },
  { title: 'Text Us', detail: PHONE, href: TEXT_HREF, icon: MessageSquare },
  { title: 'Email Us', detail: EMAIL, href: `mailto:${EMAIL}`, icon: Mail },
];

export default function ContactPage() {
  return (
    <div className="container mx-auto py-12 px-4 md:px-6">
      <div className="grid md:grid-cols-2 gap-12 items-start">
        <div className="space-y-8">
            <div className="space-y-2">
                <h1 className="text-4xl sm:text-5xl">Get in Touch</h1>
                <p className="text-muted-foreground md:text-xl/relaxed text-neutral-950">
                    Have a question or want to book a service? Send us a message and we'll get back to you shortly.
                </p>
            </div>
            <div className="space-y-4">
                {CONTACT_WAYS.map(({ title, detail, href, icon: Icon }) => (
                    <a key={title} href={href} className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                        <Card className="transition-colors hover:border-primary">
                            <CardHeader className="flex flex-row items-center gap-4">
                                <Icon className="h-8 w-8 text-primary" aria-hidden />
                                <div>
                                    <CardTitle>{title}</CardTitle>
                                    <CardDescription>{detail}</CardDescription>
                                </div>
                            </CardHeader>
                        </Card>
                    </a>
                ))}
            </div>
        </div>
        <Card className="p-2">
            <CardHeader>
                <CardTitle>Send a Message</CardTitle>
                <CardDescription>Fill out the form below.</CardDescription>
            </CardHeader>
            <CardContent>
                <ContactForm />
            </CardContent>
        </Card>
      </div>
    </div>
  );
}
