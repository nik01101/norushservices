
import { StaticImageData } from 'next/image';
import img1 from '../img/gallery/1.jpg';
import thumb1 from '../img/gallery/thumbs/1.webp';
import img2 from '../img/gallery/2.jpg';
import thumb2 from '../img/gallery/thumbs/2.webp';
import img3 from '../img/gallery/3.jpg';
import thumb3 from '../img/gallery/thumbs/3.webp';
import img4 from '../img/gallery/4.jpg';
import thumb4 from '../img/gallery/thumbs/4.webp';
import img5 from '../img/gallery/5.jpg';
import thumb5 from '../img/gallery/thumbs/5.webp';
import img6 from '../img/gallery/6.jpg';
import thumb6 from '../img/gallery/thumbs/6.webp';
import img7 from '../img/gallery/7.jpg';
import thumb7 from '../img/gallery/thumbs/7.webp';
import img8 from '../img/gallery/8.jpg';
import thumb8 from '../img/gallery/thumbs/8.webp';
import img9 from '../img/gallery/9.jpg';
import thumb9 from '../img/gallery/thumbs/9.webp';
import img10 from '../img/gallery/10.jpg';
import thumb10 from '../img/gallery/thumbs/10.webp';
import img11 from '../img/gallery/11.jpg';
import thumb11 from '../img/gallery/thumbs/11.webp';
import img12 from '../img/gallery/12.jpg';
import thumb12 from '../img/gallery/thumbs/12.webp';
import img13 from '../img/gallery/13.jpg';
import thumb13 from '../img/gallery/thumbs/13.webp';
import img14 from '../img/gallery/14.jpg';
import thumb14 from '../img/gallery/thumbs/14.webp';
import img15 from '../img/gallery/15.jpg';
import thumb15 from '../img/gallery/thumbs/15.webp';
import img16 from '../img/gallery/16.jpg';
import thumb16 from '../img/gallery/thumbs/16.webp';
import img17 from '../img/gallery/17.jpg';
import thumb17 from '../img/gallery/thumbs/17.webp';
import img18 from '../img/gallery/18.jpg';
import thumb18 from '../img/gallery/thumbs/18.webp';
import img19 from '../img/gallery/19.jpg';
import thumb19 from '../img/gallery/thumbs/19.webp';
import img20 from '../img/gallery/20.jpg';
import thumb20 from '../img/gallery/thumbs/20.webp';
import img21 from '../img/gallery/21.jpg';
import thumb21 from '../img/gallery/thumbs/21.webp';
import img22 from '../img/gallery/22.jpg';
import thumb22 from '../img/gallery/thumbs/22.webp';
import img23 from '../img/gallery/23.jpg';
import thumb23 from '../img/gallery/thumbs/23.webp';
import img24 from '../img/gallery/24.jpg';
import thumb24 from '../img/gallery/thumbs/24.webp';
import img25 from '../img/gallery/25.jpg';
import thumb25 from '../img/gallery/thumbs/25.webp';
import img26 from '../img/gallery/26.jpg';
import thumb26 from '../img/gallery/thumbs/26.webp';
import img27 from '../img/gallery/27.jpg';
import thumb27 from '../img/gallery/thumbs/27.webp';
import img28 from '../img/gallery/28.jpg';
import thumb28 from '../img/gallery/thumbs/28.webp';
import img29 from '../img/gallery/29.jpg';
import thumb29 from '../img/gallery/thumbs/29.webp';
import img30 from '../img/gallery/30.jpg';
import thumb30 from '../img/gallery/thumbs/30.webp';

interface GalleryImage {
  id: number;
  src: StaticImageData;
  /** Small copy for the grid. */
  thumb: StaticImageData;
  alt: string;
  hint: string;
}

export const galleryImages: GalleryImage[] = [
  { id: 1, src: img1, thumb: thumb1, alt: "Loft with brick walls, desks and packing foam during an office furniture job", hint: "office furniture" },
  { id: 2, src: img2, thumb: thumb2, alt: "Three-drawer herringbone wood dresser with a mirror on top", hint: "dresser assembly" },
  { id: 3, src: img3, thumb: thumb3, alt: "Herringbone wood nightstand with one drawer beside a bed", hint: "nightstand assembly" },
  { id: 4, src: img4, thumb: thumb4, alt: "White three-drawer cabinet with a diamond pattern and gold handles", hint: "cabinet assembly" },
  { id: 5, src: img5, thumb: thumb5, alt: "Dark wood ladder desk with shelves and a chair by a window", hint: "desk assembly" },
  { id: 6, src: img6, thumb: thumb6, alt: "White cabinet with black knobs in an apartment hallway", hint: "cabinet assembly" },
  { id: 7, src: img7, thumb: thumb7, alt: "Light wood chest of drawers next to an apartment door", hint: "dresser assembly" },
  { id: 8, src: img8, thumb: thumb8, alt: "Laundry closet with a stacked washer and dryer and white wire shelves", hint: "laundry shelves" },
  { id: 9, src: img9, thumb: thumb9, alt: "Boxed furniture and a rolled rug in an apartment with city views", hint: "boxed furniture" },
  { id: 10, src: img10, thumb: thumb10, alt: "Beige sectional sofa with a chaise, assembly manuals on the seat", hint: "sofa assembly" },
  { id: 11, src: img11, thumb: thumb11, alt: "White oval dining table with its assembly manual on top", hint: "table assembly" },
  { id: 12, src: img12, thumb: thumb12, alt: "Light wood cabinet with four rattan-front doors", hint: "cabinet assembly" },
  { id: 13, src: img13, thumb: thumb13, alt: "Long white dresser with its six drawers open", hint: "dresser assembly" },
  { id: 14, src: img14, thumb: thumb14, alt: "Gray chest of drawers with its assembly manual on top", hint: "dresser assembly" },
  { id: 15, src: img15, thumb: thumb15, alt: "Moving boxes and blue bags stacked in a living room", hint: "moving boxes" },
  { id: 16, src: img16, thumb: thumb16, alt: "Open moving truck with bins and furniture inside on a city street", hint: "moving truck" },
  { id: 17, src: img17, thumb: thumb17, alt: "Navy blue tufted sofa in front of a sunny window", hint: "sofa" },
  { id: 18, src: img18, thumb: thumb18, alt: "White bed with a built-in nightstand under a green wall mural", hint: "bed frame" },
  { id: 19, src: img19, thumb: thumb19, alt: "Navy hutch with open shelves and a wine rack, next to its assembly manual", hint: "hutch assembly" },
  { id: 20, src: img20, thumb: thumb20, alt: "Navy hutch with a wood counter, open shelves and a wine rack", hint: "hutch assembly" },
  { id: 21, src: img21, thumb: thumb21, alt: "Boxes, storage bins and white furniture loaded inside a moving truck", hint: "loaded truck" },
  { id: 22, src: img22, thumb: thumb22, alt: "Bedroom with a low bed, round side tables and table lamps", hint: "bedroom furniture" },
  { id: 23, src: img23, thumb: thumb23, alt: "White kitchen island with a wood top, set against a wall", hint: "kitchen island" },
  { id: 24, src: img24, thumb: thumb24, alt: "Close-up of a white kitchen island with its assembly manual", hint: "kitchen island" },
  { id: 25, src: img25, thumb: thumb25, alt: "Assembly manual held in front of a finished white kitchen island", hint: "kitchen island" },
  { id: 26, src: img26, thumb: thumb26, alt: "Light wood dresser with rattan drawer fronts and gold handles", hint: "dresser assembly" },
  { id: 27, src: img27, thumb: thumb27, alt: "Flat-screen TV mounted on a white wall", hint: "tv mounting" },
  { id: 28, src: img28, thumb: thumb28, alt: "White changing table with three drawers", hint: "changing table" },
  { id: 29, src: img29, thumb: thumb29, alt: "Green desk with a drawer unit below a framed poster on the wall", hint: "desk assembly" },
  { id: 30, src: img30, thumb: thumb30, alt: "Living room with a wall-mounted TV, an orange sofa and a lounge chair", hint: "tv mounting" }
];
