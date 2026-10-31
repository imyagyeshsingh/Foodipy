import re
from typing import Optional, Tuple
from services.api.app.models.menu import VideoPlatform


def parse_social_video_url(url: str) -> Tuple[VideoPlatform, str]:
    """
    Parses a social media video URL from Instagram or YouTube.
    Returns (platform, embed_id) or raises ValueError if invalid/unsupported.
    """
    clean_url = url.strip()

    # 1. Instagram Reels / Posts
    # Matches:
    # https://www.instagram.com/reel/C3b45XYZ/
    # https://www.instagram.com/reels/C3b45XYZ/
    # https://instagram.com/p/C3b45XYZ/
    insta_match = re.search(
        r"(?:https?:\/\/)?(?:www\.)?instagram\.com\/(?:reel|reels|p)\/([A-Za-z0-9_-]+)",
        clean_url,
    )
    if insta_match:
        return VideoPlatform.INSTAGRAM_REEL, insta_match.group(1)

    # 2. YouTube Shorts
    # Matches: https://www.youtube.com/shorts/dQw4w9WgXcQ or https://m.youtube.com/shorts/...
    yt_shorts_match = re.search(
        r"(?:https?:\/\/)?(?:(?:www|m)\.)?youtube\.com\/shorts\/([A-Za-z0-9_-]{11})",
        clean_url,
    )
    if yt_shorts_match:
        return VideoPlatform.YOUTUBE_SHORTS, yt_shorts_match.group(1)

    # 3. YouTube standard video / youtu.be
    # Matches:
    # https://www.youtube.com/watch?v=dQw4w9WgXcQ
    # https://m.youtube.com/watch?v=dQw4w9WgXcQ
    # https://youtu.be/dQw4w9WgXcQ
    yt_standard_match = re.search(
        r"(?:https?:\/\/)?(?:(?:www|m)\.)?(?:youtube\.com\/watch\?.*?v=|youtu\.be\/)([A-Za-z0-9_-]{11})",
        clean_url,
    )
    if yt_standard_match:
        return VideoPlatform.YOUTUBE_VIDEO, yt_standard_match.group(1)

    raise ValueError(
        "Unsupported video URL. Please provide a valid Instagram Reel (e.g., https://instagram.com/reel/...) "
        "or YouTube link (e.g., https://youtube.com/watch?v=... or /shorts/...)."
    )
