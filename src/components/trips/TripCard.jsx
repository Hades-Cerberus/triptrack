import React from "react";
import { Link } from "react-router-dom";
import { MapPin, Calendar, Users } from "lucide-react";
import { Image } from "@/components/ui/image";

export default function TripCard({ trip, memberCount, expenseTotal }) {
  const sym = trip.currency_symbol || "$";
  return (
    <Link
      to={`/trip/${trip.id}`}
      className="block rounded-2xl overflow-hidden bg-card border border-border shadow-sm hover:shadow-md transition-shadow"
    >
      <div className="h-28 bg-gradient-to-br from-primary to-accent relative">
        {trip.cover_image_url && (
          <Image
            src={trip.cover_image_url}
            alt={trip.name}
            className="w-full h-full object-cover"
            fittingType="fill"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
      </div>
      <div className="p-4">
        <h3 className="font-bold text-lg text-foreground truncate">{trip.name}</h3>
        {trip.destination && (
          <div className="flex items-center gap-1 text-muted-foreground text-sm mt-1">
            <MapPin className="w-3.5 h-3.5" />
            <span className="truncate">{trip.destination}</span>
          </div>
        )}
        <div className="flex items-center justify-between mt-3 text-sm">
          <div className="flex items-center gap-1 text-muted-foreground">
            <Users className="w-3.5 h-3.5" />
            <span>{memberCount} members</span>
          </div>
          <span className="font-bold text-primary">
            {sym}
            {(expenseTotal || 0).toFixed(2)}
          </span>
        </div>
      </div>
    </Link>
  );
}