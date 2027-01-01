package com.padosi.model;

public enum PollStatus {
    OPEN,
    THRESHOLD_MET,
    LOCKED,
    ORDERED,
    DELIVERED,
    EXPIRED,
    CANCELLED;

    public boolean isJoinable() {
        return this == OPEN || this == THRESHOLD_MET;
    }

    public boolean isActiveOnRadar() {
        return this == OPEN || this == THRESHOLD_MET || this == LOCKED || this == ORDERED;
    }
}
