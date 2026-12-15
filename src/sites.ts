export const sites = {
  reddit: {
    name: "Reddit",
    hosts: [
      "reddit.com",
      "www.reddit.com",
      "old.reddit.com",
      "new.reddit.com",
      "sh.reddit.com",
    ],
    units:
      'shreddit-post,shreddit-comment,article,[data-testid="post-container"],[data-testid="comment"],.thing.link,.thing.comment > .entry,shreddit-post-title,faceplate-tracker[source="search"]',
  },
  x: {
    name: "X / Twitter",
    hosts: [
      "x.com",
      "www.x.com",
      "twitter.com",
      "www.twitter.com",
      "mobile.twitter.com",
    ],
    units:
      'article,[data-testid="tweet"],[data-testid="trend"],[data-testid="UserCell"],[data-testid="TypeaheadUser"],[data-testid="card.wrapper"]',
  },
  youtube: {
    name: "YouTube",
    hosts: ["www.youtube.com", "youtube.com", "m.youtube.com"],
    units:
      "ytd-rich-item-renderer,ytd-video-renderer,ytd-grid-video-renderer,ytd-compact-video-renderer,yt-lockup-view-model,ytm-shorts-lockup-view-model,ytd-reel-item-renderer,ytd-reel-video-renderer,ytd-comment-view-model,ytd-comment-renderer,ytd-post-renderer,ytd-backstage-post-renderer,ytd-playlist-renderer,ytd-playlist-panel-video-renderer,ytd-channel-renderer,ytd-watch-metadata,#above-the-fold #title,#movie_player,ytd-search-refinement-card-renderer,ytm-video-with-context-renderer,ytm-compact-video-renderer,ytm-comment-renderer,ytm-reel-item-renderer,ytm-slim-video-metadata-renderer,.ytp-videowall-still,.ytp-ce-element",
  },
};
export type Site = keyof typeof sites;
export const siteKeys = Object.keys(sites) as Site[];
export function siteFor(url: URL) {
  return url.protocol === "https:"
    ? siteKeys.find((key) => sites[key].hosts.includes(url.hostname))
    : undefined;
}
export const media =
  'img,video,audio,canvas,picture,iframe,svg image,[role="img"][style*="background"],[style*="background-image"],[data-testid="tweetPhoto"],[data-testid="videoPlayer"],ytd-thumbnail,yt-thumbnail-view-model,shreddit-player,shreddit-async-loader[bundlename="gallery-carousel"]';
