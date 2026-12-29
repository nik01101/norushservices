/** The service that needs two addresses. Matches `serviceId` in the services catalog. */
export const MOVING_SERVICE_ID = 'local-moving';

export const HOME_SIZES = ['A few items', 'Studio', '1 bedroom', '2 bedrooms', '3 bedrooms', '4+ bedrooms', 'Office'];

/** Extra details of a moving booking, saved as `move` on the booking document. */
export interface MoveDetails {
  origin: string;
  originFloor: string;
  originElevator: string; // 'Yes' | 'No'
  destination: string;
  destinationFloor: string;
  destinationElevator: string; // 'Yes' | 'No'
  homeSize: string;
}

export const EMPTY_MOVE: MoveDetails = {
  origin: '',
  originFloor: '',
  originElevator: '',
  destination: '',
  destinationFloor: '',
  destinationElevator: '',
  homeSize: '',
};

const access = (floor: string, elevator: string) => `Floor ${floor}, ${elevator === 'Yes' ? 'elevator' : 'no elevator'}`;

/** The same labels and wording for the review step, the admin panel and the emails. */
export function moveRows(move: MoveDetails): [label: string, value: string][] {
  return [
    ['From', `${move.origin}\n${access(move.originFloor, move.originElevator)}`],
    ['To', `${move.destination}\n${access(move.destinationFloor, move.destinationElevator)}`],
    ['Home size', move.homeSize],
  ];
}
