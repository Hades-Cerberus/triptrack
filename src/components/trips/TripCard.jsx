import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { MapPin, Users, MoreVertical, Pencil, Trash2, LogOut } from "lucide-react";
import { getPaletteStyle } from "@/lib/tripPalettes";
import { Image } from "@/components/ui/image";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

export default function TripCard({
  trip,
  memberCount,
  expenseTotal,
  membership,
  onEdit,
  onDelete,
  onLeave,
}) {
  const navigate = useNavigate();
  const sym = trip.currency_symbol || "$";
  const role = membership?.role;
  const isAdmin = role === "admin";
  const isCoAdmin = role === "co_admin";

  const handleSelect = (action) => {
    if (action === "edit") onEdit?.(trip);
    else if (action === "delete") onDelete?.(trip);
    else if (action === "leave") onLeave?.(trip);
  };

  return (
    <motion.div
      onClick={() => navigate(`/trip/${trip.id}`)}
      className="relative block rounded-2xl overflow-hidden bg-card border border-border shadow-sm cursor-pointer"
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: "spring", stiffness: 400, damping: 22 }}
    >
      <div className="h-28 bg-gradient-to-br from-primary to-accent relative" style={getPaletteStyle(trip.theme_palette)}>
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
        <div className="flex items-center gap-2 pr-8">
          <h3 className="font-bold text-lg text-foreground truncate">
            {trip.name}
          </h3>
          {trip.is_demo && (
            <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary text-primary-foreground uppercase tracking-wide">
              Demo
            </span>
          )}
        </div>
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

      {(isAdmin || isCoAdmin || membership) && !trip.is_demo && (
        <div className="absolute top-2 right-2 z-10" onClick={(e) => e.stopPropagation()}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button aria-label="Trip options" className="min-w-[44px] min-h-[44px] p-1.5 rounded-lg bg-black/30 text-white hover:bg-black/50 backdrop-blur-sm flex items-center justify-center">
                <MoreVertical className="w-4 h-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {isAdmin && (
                <DropdownMenuItem onClick={() => handleSelect("edit")}>
                  <Pencil className="w-4 h-4" /> Edit
                </DropdownMenuItem>
              )}
              {isCoAdmin && !isAdmin && (
                <DropdownMenuItem onClick={() => handleSelect("edit")}>
                  <Pencil className="w-4 h-4" /> Edit
                </DropdownMenuItem>
              )}
              {isAdmin && (
                <DropdownMenuItem
                  onClick={() => handleSelect("delete")}
                  className="text-destructive"
                >
                  <Trash2 className="w-4 h-4" /> Delete
                </DropdownMenuItem>
              )}
              {membership && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => handleSelect("leave")}
                    className="text-destructive"
                  >
                    <LogOut className="w-4 h-4" /> Leave
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </motion.div>
  );
}