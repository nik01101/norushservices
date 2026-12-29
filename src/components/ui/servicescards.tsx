
import Link from 'next/link';
import Image from 'next/image';
import { Card, CardContent} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Spotlight } from '@/components/tuls/Spotlight';
import { getServiceTexts } from '@/lib/service-cards';
import { ArrowRight } from 'lucide-react';
import furnitureImage from '../../img/landing/3.webp';
import mountingImage from '../../img/landing/2.webp';
import trashImage from '../../img/landing/trashremoval.webp';
import movingImage from '../../img/landing/1.webp';

const CARDS = [
    { serviceId: 'furniture-assembly', imageUrl: furnitureImage },
    { serviceId: 'tv-mounting', imageUrl: mountingImage },
    { serviceId: 'trash-removal', imageUrl: trashImage },
    { serviceId: 'local-moving', imageUrl: movingImage },
];

export async function ServicesCards() {
    const texts = await getServiceTexts();
    const services = CARDS.map((card) => ({ ...card, ...texts[card.serviceId] }));

    return (
        <section id="services" className="w-full py-12 md:py-24 lg:py-32 sectionbg relative">
            <div className="flex flex-col items-center justify-center space-y-4 text-center">
                <div className="space-y-2">
                <h2 className="text-4xl sm:text-5xl">Our Services</h2>
                <p className="max-w-[900px] text-muted-foreground md:text-xl/relaxed lg:text-base/relaxed xl:text-xl/relaxed text-neutral-950">
                    From assembling flat-pack furniture to mounting your new TV, we've got you covered.
                </p>
                </div>
            </div>
            <div className="container mx-auto px-8 md:px-6 py-9">
                    <Spotlight className="grid grid-cols-1 gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4 justify-center">
                        {services.map((service) => {
                          const displayPrice = service.price ? service.price.replace(/^\$\$/, '$') : 'Fixed Rate';
                          const note = service.priceNote;
                          return (
                            <Card key={service.serviceId} data-spotlight className="mx-auto bg-secondary text-secondary-foreground rounded-3xl overflow-hidden flex flex-col shadow-lg border-none max-w-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl">
                                <div className="p-2">
                                <div className="relative aspect-[4/3] rounded-2xl overflow-hidden transform-gpu [transform:translateZ(0)]">
                                <Image
                                    src={service.imageUrl}
                                    alt={service.name}
                                    fill
                                    placeholder="blur"
                                    className="object-cover transition-transform duration-300 hover:scale-105"
                                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                                />
                                </div>
                                </div>
                                <CardContent className="p-6 flex-grow flex flex-col">
                                <h3 className="font-headline text-3xl font-[Akira] uppercase text-secondary-foreground leading-tight">{service.name}</h3>
                                <p className="mt-2 text-secondary-foreground/90 flex-grow">{service.description}</p>
                                {note && (
                                    <p className="mt-2 text-sm text-[#f0b27a] font-medium">{note}</p>
                                )}
                                <div className="mt-6 flex flex-wrap justify-between items-center gap-3">
                                    <p className="whitespace-nowrap text-3xl lg:text-2xl xl:text-3xl font-bold text-accent">{displayPrice}</p>
                                    <Button asChild className="bg-accent text-accent-foreground rounded-lg hover:bg-[#f0b27a] transition-transform active:scale-95">
                                    <Link href={`/book/${service.serviceId}`}>
                                        Book Now <ArrowRight className="ml-2 h-4 w-4" />
                                    </Link>
                                    </Button>
                                </div>
                                </CardContent>
                            </Card>
                          );
                        })}
                    </Spotlight>
                </div>
        </section>
    );
}
