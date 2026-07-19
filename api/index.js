import axios from "axios";

export default async function handler(req, res) {
    const target = req.query.url;

    if (!target) {
        return res.status(400).json({
            error: "Missing url parameter"
        });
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
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
            },
            responseType: "arraybuffer",
            validateStatus: () => true
        });

        Object.entries(response.headers).forEach(([key, value]) => {
            if (
                key.toLowerCase() !== "content-length" &&
                key.toLowerCase() !== "content-type"
            ) {
                res.setHeader(key, value);
            }
        });

        res.statusCode = response.status;

        if (isM3U8) {
            res.setHeader(
                "Content-Type",
                "application/x-mpegURL"
            );

            let data = response.data.toString("utf8");

            const base =
                new URL(target).origin +
                new URL(target).pathname.replace(
                    /[^\/]+$/,
                    ""
                );

            const proxy =
                `https://${req.headers.host}/api?url=`;

            data = data
                .split("\n")
                .map(line => {
                    if (
                        !line.trim() ||
                        line.startsWith("#")
                    ) {
                        return line;
                    }

                    let absolute = line;

                    if (!line.startsWith("http")) {
                        absolute = base + line;
                    }

                    return proxy +
                        encodeURIComponent(absolute);
                })
                .join("\n");

            return res.send(data);
        }

        res.setHeader(
            "Content-Type",
            "video/mp2t"
        );

        return res.send(response.data);

    } catch (err) {
        return res.status(500).json({
            error: err.message
        });
    }
}
