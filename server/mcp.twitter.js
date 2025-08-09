import { config } from "dotenv";
config();
import { TwitterApi } from "twitter-api-v2";

const twitterClient = new TwitterApi({
  appKey: process.env.TWITTER_API_KEY,
  appSecret: process.env.TWITTER_API_SECRET,
  accessToken: process.env.TWITTER_ACCESS_TOKEN,
  accessSecret: process.env.TWITTER_ACCESS_SECRET,
});

export async function createPost(status) {
  const newTweet = await twitterClient.v2.tweet(status);
  return {
    content: [
      {
        type: "text",
        text: `Tweet created successfully: ${status}`,
      },
    ],
  };
}
