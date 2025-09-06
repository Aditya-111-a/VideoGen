import { serial, text, pgTable, pgSchema,varchar, json, boolean } from "drizzle-orm/pg-core";

export const Users = pgTable("users", {
    id: serial("id").primaryKey(),
    name: varchar("name").notNull(),
    email: varchar("email").notNull(),
    imageUrl: varchar("imageUrl")
});

export const VideoData = pgTable("video_data", {
    id: serial("id").primaryKey(),
    script: json("script").notNull(),
    audioFileUrl: varchar("audioFileUrl").notNull(),
    captions: json("captions").notNull(),
    imageList: varchar("imageList").array(),
    videoUrls: varchar("videoUrls").array(),
    models3D: varchar("models3D").array(),
    isGettyImages: boolean("isGettyImages").default(false),
    is3DVideo: boolean("is3DVideo").default(false),
    userEmail: varchar("userEmail").notNull()
});

