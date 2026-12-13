from textblob import TextBlob


def analyze_sentiment(text: str) -> tuple[float, str]:
    polarity = round(float(TextBlob(text).sentiment.polarity), 3)
    if polarity > 0.1:
        label = "Positive"
    elif polarity < -0.1:
        label = "Negative"
    else:
        label = "Neutral"
    return polarity, label