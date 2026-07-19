import express from "express";
import axios from "axios";
import cors from "cors";
import dotenv from "dotenv";
import serverless from "serverless-http";

dotenv.config();

const app = express();

app.use(cors());

app.get("/", async (req, res) => {
    const target = req.query.url;

    if (!target) {
        return res.status(400).json({ error: "Missing url parameter" });
    }

    try {
        const isM3U8 = target.includes(".m3u8");

        const response = await axios.get(target, {
            headers: {
                Accept: "*/*",
                "Accept-Language": "en-US,en;q=0.9",
                Origin: "https://nextgencloudfabric.com",
                Referer: "https://nextgencloudfabric.com/",
                "User-Agent":
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36...",
            },
            responseType: "arraybuffer",
            validateStatus: () => true,
        });

        res.status(response.status);

        Object.entries(response.headers).forEach(([key, value]) => {
            if (
                key.toLowerCase() !== "content-length" &&
                key.toLowerCase() !== "content-type"
            ) {
                res.setHeader(key, value);
            }
        });

        if (isM3U8) {
            res.setHeader("Content-Type", "application/x-mpegURL");

            let data = response.data.toString("utf8");

            const targetUrlObj = new URL(target);

            const baseUrl =
                targetUrlObj.origin +
                targetUrlObj.pathname.substring(
                    0,
                    targetUrlObj.pathname.lastIndexOf("/") + 1
                );

            const proxyHost = `${req.protocol}://${req.get("host")}/`;

            const lines = data.split("\n");

            const rewrittenLines = lines.map((line) => {
                const trimmed = line.trim();

                if (trimmed.length === 0 || trimmed.startsWith("#")) {
                    return line;
                }

                let absoluteUrl = trimmed;

                if (
                    !trimmed.startsWith("http://") &&
                    !trimmed.startsWith("https://")
                ) {
                    absoluteUrl = trimmed.startsWith("/")
                        ? targetUrlObj.origin + trimmed
                        : baseUrl + trimmed;
                }

                try {
                    const resolvedUrlObj = new URL(absoluteUrl);

                    targetUrlObj.searchParams.forEach((value, key) => {
                        if (!resolvedUrlObj.searchParams.has(key)) {
                            resolvedUrlObj.searchParams.set(key, value);
                        }
                    });

                    absoluteUrl = resolvedUrlObj.toString();
                } catch {}

                return `${proxyHost}?url=${encodeURIComponent(
                    absoluteUrl
                )}`;
            });

            res.send(rewrittenLines.join("\n"));
        } else {
            res.setHeader("Content-Type", "video/mp2t");
            res.send(response.data);
        }
    } catch (err) {
        res.status(500).json({
            error: err.message,
        });
    }
});

export default serverless(app);
