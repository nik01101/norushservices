import Image from 'next/image';
import { Carousel } from '@/components/tuls/Carousel';
import furnitureImage from '../../img/landing/3.webp';
import mountingImage from '../../img/landing/2.webp';
import trashImage from '../../img/landing/trashremoval.webp';
import movingImage from '../../img/landing/mount2.webp';

const slides = [
  { src: furnitureImage, alt: 'Expert furniture assembly service by No Rush in New York City' },
  { src: mountingImage, alt: 'Professional TV and wall mounting service in NYC' },
  { src: trashImage, alt: 'Prompt furniture and trash removal service' },
  { src: movingImage, alt: 'Local residential and office moving service in New York' },
];

export function LandingCarousel() {
  return (
    <Carousel label="Recent No Rush jobs" className="aspect-[4/5] w-full max-w-xl rounded-3xl">
      {slides.map((slide, i) => (
        <Image
          key={slide.alt}
          src={slide.src}
          alt={slide.alt}
          fill
          className="object-cover"
          priority={i === 0}
          placeholder="blur"
          sizes="(max-width: 640px) 100vw, 576px"
        />
      ))}
    </Carousel>
  );
}
