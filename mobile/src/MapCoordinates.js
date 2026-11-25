import React from 'react';
import { Body } from './ui';
import { validPoint } from './sessionRules';

export default function MapCoordinates({ point, peer }) {
  if (validPoint(peer)) return <Body>Live position · {peer.latitude.toFixed(5)}, {peer.longitude.toFixed(5)}</Body>;
  if (validPoint(point)) return <Body>Pickup · {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}</Body>;
  return null;
}
