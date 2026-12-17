"""Curate data/gaokao-words.json by removing primary-school/trivial function words,
fixing capitalization & typo artifacts, and stripping scraped personal-name noise."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'data/gaokao-words.json'

# Elementary A1 / primary-school / trivial grammar / pure geographic proper nouns / broken abbreviations
EXCLUDE = {
    # Articles, pronouns, determiners, basic auxiliaries & interjections
    'a', 'an', 'the',
    'i', 'me', 'my', 'mine', 'myself',
    'you', 'your', 'yours', 'yourself', 'yourselves',
    'he', 'him', 'his', 'himself',
    'she', 'her', 'hers', 'herself',
    'it', 'its', 'itself',
    'we', 'us', 'our', 'ours', 'ourselves',
    'they', 'them', 'their', 'theirs', 'themselves',
    'this', 'that', 'these', 'those',
    'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
    'do', 'does', 'did', 'done', 'have', 'has', 'had',
    'can', 'could', 'will', 'would', 'shall', 'should', 'may', 'might', 'must',
    'not', 'no', 'yes', 'oh', 'ok', 'hi', 'hey', 'hello', 'bye', 'goodbye',
    'ha', 'yeah', 'please', 'sorry', 'thank', 'thanks', 'welcome',

    # Basic prepositions, conjunctions, WH-words, ultra-basic adverbs/quantifiers
    'in', 'on', 'at', 'to', 'of', 'for', 'by', 'up', 'off', 'out', 'as', 'if',
    'or', 'and', 'but', 'so', 'than', 'from', 'with', 'into', 'over', 'under',
    'about', 'above', 'after', 'again', 'ago', 'all', 'also', 'always', 'any',
    'anyone', 'anything', 'anywhere', 'around', 'away', 'back', 'because',
    'before', 'behind', 'below', 'beside', 'between', 'both', 'down', 'during',
    'each', 'early', 'else', 'enough', 'even', 'ever', 'every', 'everyone',
    'everything', 'everywhere', 'far', 'fast', 'few', 'here', 'how', 'just',
    'last', 'late', 'later', 'less', 'little', 'long', 'lot', 'lots', 'many',
    'maybe', 'more', 'most', 'much', 'near', 'never', 'next', 'nobody',
    'nothing', 'now', 'often', 'once', 'only', 'other', 'really', 'same',
    'several', 'since', 'some', 'somebody', 'someone', 'something', 'sometimes',
    'somewhere', 'soon', 'still', 'such', 'then', 'there', 'through', 'today',
    'together', 'tomorrow', 'tonight', 'too', 'twice', 'until', 'usually',
    'very', 'well', 'what', 'when', 'where', 'which', 'while', 'who', 'whom',
    'whose', 'why', 'without', 'yesterday', 'yet',

    # Basic numbers, days, months, seasons, compass
    'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight',
    'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen',
    'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'thirty',
    'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety', 'hundred',
    'thousand', 'million', 'first', 'second', 'third', 'fourth', 'fifth',
    'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth',
    'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
    'january', 'february', 'march', 'april', 'june', 'july', 'august',
    'september', 'october', 'november', 'december',
    'spring', 'summer', 'autumn', 'winter',
    'north', 'south', 'east', 'west',

    # Pure geographic / nationality proper nouns
    'africa', 'african', 'america', 'american', 'arabic', 'asia', 'asian',
    'australia', 'australian', 'belgium', 'britain', 'british', 'canada',
    'canadian', 'china', 'chinese', 'egypt', 'egyptian', 'england', 'english',
    'europe', 'european', 'france', 'french', 'frenchman', 'german', 'germany',
    'greece', 'greek', 'iceland', 'india', 'indian', 'ireland', 'irish',
    'italian', 'italy', 'japan', 'japanese', 'london', 'mexican', 'mexico',
    'moscow', 'oceania', 'ottawa', 'paris', 'russia', 'russian', 'scotland',
    'scottish', 'shanghai', 'spain', 'spanish', 'swiss', 'switzerland',
    'tibet', 'tibetan', 'tokyo',

    # Broken abbreviations / typos / duplicate plural
    'ad', 'cd', 'dvd', 'dr', 'gy', 'hur', 'mm', 'pm', 'tv', 'uk', 'un',
    'chain stores',

    # Primary-school A1 concrete nouns: food & drink
    'apple', 'banana', 'pear', 'peach', 'grape', 'lemon', 'orange', 'melon',
    'watermelon', 'cake', 'bread', 'rice', 'noodle', 'milk', 'tea', 'coffee',
    'juice', 'soup', 'meat', 'fish', 'egg', 'chicken', 'beef', 'pork', 'ham',
    'potato', 'tomato', 'carrot', 'onion', 'salad', 'sandwich', 'hamburger',
    'pizza', 'candy', 'chocolate', 'cookie', 'biscuit', 'pie', 'bun', 'jam',
    'honey', 'sugar', 'salt', 'butter', 'cheese', 'water', 'ice', 'food',
    'drink', 'eat', 'breakfast', 'lunch', 'dinner', 'supper', 'meal',

    # Primary-school animals
    'cat', 'dog', 'pig', 'cow', 'ox', 'hen', 'duck', 'bird', 'bear', 'bee',
    'ant', 'fox', 'frog', 'horse', 'lion', 'monkey', 'mouse', 'panda',
    'rabbit', 'sheep', 'goat', 'snake', 'tiger', 'wolf', 'elephant', 'giraffe',
    'zebra', 'kangaroo', 'whale', 'shark', 'dolphin', 'zoo', 'pet',

    # Basic colors
    'red', 'blue', 'green', 'yellow', 'black', 'white', 'pink', 'brown',
    'grey', 'gray', 'purple', 'color', 'colour',

    # Basic family & people
    'dad', 'daddy', 'mom', 'mommy', 'mum', 'mummy', 'father', 'mother',
    'parent', 'son', 'daughter', 'brother', 'sister', 'uncle', 'aunt', 'cousin',
    'grandpa', 'grandma', 'grandfather', 'grandmother', 'grandparent',
    'family', 'baby', 'boy', 'girl', 'kid', 'child', 'children', 'man',
    'woman', 'husband', 'wife', 'friend', 'people', 'person', 'king', 'queen',
    'teacher', 'student', 'pupil', 'doctor', 'nurse', 'driver', 'farmer',
    'worker', 'police', 'policeman', 'sir', 'mr', 'mrs', 'miss', 'ms',
    'madam', 'lady', 'gentleman', 'boss', 'cook', 'singer', 'actor', 'actress',

    # Basic body parts
    'head', 'hair', 'face', 'eye', 'ear', 'nose', 'mouth', 'lip', 'tooth',
    'tongue', 'neck', 'arm', 'hand', 'finger', 'leg', 'knee', 'foot', 'toe',
    'body', 'heart', 'back', 'skin', 'blood',

    # Classroom, home, clothing, places & transport
    'pen', 'pencil', 'book', 'notebook', 'bag', 'desk', 'chair', 'ruler',
    'eraser', 'rubber', 'chalk', 'blackboard', 'paper', 'map', 'clock',
    'watch', 'phone', 'telephone', 'photo', 'photograph', 'picture', 'card',
    'box', 'cup', 'glass', 'bowl', 'plate', 'dish', 'spoon', 'knife', 'fork',
    'chopstick', 'bottle', 'pot', 'pan', 'bed', 'table', 'sofa', 'lamp',
    'mirror', 'towel', 'soap', 'brush', 'comb', 'door', 'window', 'wall',
    'floor', 'roof', 'room', 'house', 'home', 'kitchen', 'bathroom', 'bedroom',
    'toilet', 'garden', 'yard', 'school', 'class', 'classmate', 'classroom',
    'homework', 'lesson', 'library', 'playground', 'park', 'shop', 'store',
    'supermarket', 'market', 'hospital', 'hotel', 'restaurant', 'bank',
    'cinema', 'theater', 'theatre', 'museum', 'station', 'airport', 'street',
    'road', 'bridge', 'city', 'town', 'village', 'country', 'world',
    'car', 'bus', 'cab', 'bike', 'bicycle', 'taxi', 'train', 'subway',
    'plane', 'airplane', 'ship', 'boat', 'truck', 'van',
    'hat', 'cap', 'coat', 'shirt', 't-shirt', 'skirt', 'dress', 'shoe',
    'boot', 'sock', 'glove', 'scarf', 'sweater', 'jacket', 'jeans', 'trousers',
    'pants', 'shorts', 'clothes', 'pocket', 'button',

    # Nature & weather basics
    'sun', 'moon', 'star', 'sky', 'cloud', 'rain', 'snow', 'wind', 'fog',
    'weather', 'hot', 'cold', 'warm', 'cool', 'sunny', 'rainy', 'windy',
    'cloudy', 'snowy', 'wet', 'dry', 'tree', 'flower', 'grass', 'leaf',
    'plant', 'wood', 'river', 'lake', 'sea', 'ocean', 'beach', 'sand',
    'hill', 'mountain', 'island', 'forest', 'rock', 'stone', 'mud', 'earth',
    'land', 'air', 'fire', 'smoke', 'gold', 'silver', 'iron', 'oil', 'gas',

    # Basic adjectives (A1)
    'big', 'small', 'large', 'tall', 'short', 'high', 'low', 'wide', 'fat',
    'thin', 'old', 'new', 'young', 'good', 'bad', 'nice', 'fine', 'great',
    'happy', 'sad', 'angry', 'glad', 'tired', 'hungry', 'thirsty', 'sick',
    'ill', 'healthy', 'busy', 'free', 'easy', 'hard', 'difficult', 'heavy',
    'light', 'clean', 'dirty', 'cheap', 'expensive', 'rich', 'poor', 'strong',
    'weak', 'slow', 'quick', 'quiet', 'loud', 'noisy', 'dark', 'bright',
    'beautiful', 'pretty', 'handsome', 'cute', 'lovely', 'ugly', 'clever',
    'smart', 'kind', 'friendly', 'funny', 'fun', 'interesting', 'boring',
    'excited', 'exciting', 'sweet', 'sour', 'bitter', 'delicious', 'yummy',
    'full', 'empty', 'open', 'closed', 'ready', 'sure', 'true', 'false',
    'wrong', 'right', 'left', 'real', 'safe', 'dangerous', 'famous', 'popular',
    'lucky', 'polite', 'shy', 'lazy', 'brave', 'warm', 'soft', 'round',
    'square', 'straight', 'deep', 'dear', 'favorite', 'favourite', 'special',
    'important', 'different', 'useful', 'helpful', 'careful', 'wonderful',
    'terrible', 'horrible', 'afraid', 'alone', 'asleep', 'awake',

    # Basic everyday verbs (A1)
    'go', 'come', 'get', 'give', 'take', 'make', 'see', 'look', 'watch',
    'hear', 'listen', 'say', 'speak', 'talk', 'tell', 'ask', 'answer', 'read',
    'write', 'draw', 'paint', 'sing', 'dance', 'play', 'run', 'walk', 'jump',
    'swim', 'fly', 'sit', 'stand', 'sleep', 'wake', 'wash', 'wear', 'put',
    'buy', 'sell', 'pay', 'cost', 'send', 'bring', 'carry', 'help', 'love',
    'like', 'enjoy', 'hate', 'want', 'need', 'hope', 'wish', 'know', 'think',
    'feel', 'find', 'keep', 'let', 'try', 'use', 'work', 'study', 'learn',
    'teach', 'live', 'stay', 'wait', 'stop', 'start', 'begin', 'end', 'finish',
    'turn', 'move', 'call', 'meet', 'visit', 'show', 'smile', 'laugh', 'cry',
    'die', 'kill', 'cut', 'hit', 'win', 'lose', 'grow', 'ride', 'drive',
    'climb', 'fall', 'hold', 'pull', 'push', 'close', 'shut', 'sweep', 'throw',
    'catch', 'kick', 'kiss', 'hug', 'shake', 'nod', 'wave', 'point', 'touch',
    'smell', 'taste', 'remember', 'forget', 'understand', 'believe', 'decide',
    'choose', 'agree', 'arrive', 'leave', 'return', 'travel', 'fly', 'spend',
    'save', 'borrow', 'lend', 'share', 'build', 'fix', 'repair', 'break',
    'burn', 'drop', 'pick', 'wear', 'dress', 'change', 'check', 'count',
    'copy', 'print', 'type', 'click', 'search', 'follow', 'join', 'pass',
    'fail', 'miss', 'hurry', 'rest', 'relax', 'shout', 'bark', 'bite', 'dig',
    'feed', 'fry', 'boil', 'bake', 'mix', 'pour', 'fill', 'pack', 'tie',

    # Basic time / school / leisure nouns (A1)
    'day', 'night', 'morning', 'afternoon', 'evening', 'noon', 'midnight',
    'week', 'weekend', 'month', 'year', 'time', 'hour', 'minute', 'age',
    'birthday', 'party', 'game', 'sport', 'ball', 'football', 'soccer',
    'basketball', 'volleyball', 'baseball', 'tennis', 'ping-pong', 'chess',
    'music', 'song', 'piano', 'guitar', 'violin', 'drum', 'film', 'movie',
    'story', 'news', 'newspaper', 'magazine', 'letter', 'email', 'message',
    'word', 'sentence', 'name', 'number', 'money', 'dollar', 'yuan', 'pound',
    'coin', 'price', 'job', 'way', 'thing', 'place', 'part', 'side', 'top',
    'bottom', 'front', 'middle', 'center', 'centre', 'corner', 'idea', 'plan',
    'dream', 'gift', 'present', 'toy', 'doll', 'kite', 'balloon', 'umbrella',
    'key', 'lock', 'bell', 'fan', 'computer', 'internet', 'website', 'radio',
    'camera', 'video', 'ticket', 'passport', 'holiday', 'vacation', 'trip',
    'tour', 'picnic', 'camp', 'life', 'dream', 'luck', 'joy', 'smile', 'tear',
    'voice', 'sound', 'noise', 'light', 'color', 'shape', 'size', 'line',
    'dot', 'page', 'date', 'question', 'problem', 'mistake', 'test', 'exam',
    'grade', 'score', 'prize', 'club', 'team', 'group', 'member', 'hero',
    'king', 'flag', 'sign', 'rule', 'law', 'war', 'peace', 'god',
    'math', 'maths', 'art', 'science', 'history', 'music', 'english',
    'hobby', 'diary', 'menu', 'bill', 'list', 'note', 'stamp', 'post',
    'mail', 'address', 'zip', 'code', 'ring', 'watch', 'glasses', 'wallet',
    'purse', 'belt', 'tie', 'flag', 'gun', 'pet', 'vet', 'lab', 'gym', 'pub',
    'bar', 'inn', 'fan', 'web', 'net', 'pin', 'lid', 'jar', 'tin', 'can',
    'cap', 'tap', 'mat', 'rag', 'mop', 'bat', 'rat', 'dot', 'joy', 'cry',
    'die', 'dig', 'dry', 'ear', 'eat', 'egg', 'end', 'eye', 'far', 'fat',
    'fit', 'fly', 'fog', 'fox', 'fry', 'fun', 'fur', 'gas', 'get', 'god',
    'gun', 'hat', 'hay', 'hen', 'hit', 'hot', 'hug', 'ice', 'ill', 'ink',
    'jam', 'jar', 'jaw', 'jet', 'job', 'jog', 'key', 'kid', 'lap', 'lay',
    'leg', 'let', 'lid', 'lie', 'lip', 'lot', 'low', 'mad', 'man', 'map',
    'mat', 'mix', 'mop', 'mud', 'net', 'new', 'nod', 'nut', 'oil', 'old',
    'own', 'pan', 'pay', 'pea', 'pen', 'pet', 'pie', 'pig', 'pin', 'pop',
    'pot', 'put', 'rat', 'raw', 'red', 'rid', 'rob', 'rot', 'row', 'run',
    'sad', 'say', 'sea', 'see', 'set', 'sew', 'shy', 'sir', 'sit', 'six',
    'ski', 'sky', 'sob', 'son', 'sun', 'tap', 'tax', 'tea', 'ten', 'tie',
    'tin', 'tip', 'ton', 'top', 'toy', 'try', 'two', 'use', 'wag', 'war',
    'wax', 'way', 'web', 'wet', 'win', 'zip', 'zoo',
}

# Keep high-value exam 3-letter words even if short (polysemous / exam-tested)
KEEP_HIGH_VALUE = {
    'act', 'add', 'aid', 'aim', 'ash', 'ban', 'bay', 'beg', 'bid', 'bow',
    'dam', 'dip', 'due', 'fax', 'fee', 'flu', 'law', 'nor', 'owe', 'per',
    'ray', 'rid', 'rob', 'rot', 'row', 'sew', 'sob', 'sow', 'spy', 'tax',
    'tip', 'ton', 'via', 'wag', 'wax', 'woo',
}
EXCLUDE -= KEEP_HIGH_VALUE

# Mistakenly capitalized common words in the legacy list
FORCE_LOWER = {
    'Baby': 'baby',
    'Dynamic': 'dynamic',
    'Dynasty': 'dynasty',
    'FALSE': 'false',
    'Indicate': 'indicate',
    'Lost': 'lost',
    'Mosquito': 'mosquito',
    'Scratch': 'scratch',
    'TRUE': 'true',
}

def clean_translation(text: str) -> str:
    t = re.sub(r'\s+', ' ', (text or '').strip())
    # Strip trailing scraped personal-name noise like: n. (Able)人名；(伊朗)阿布勒；(英)埃布尔
    t = re.sub(r'\s*n\.\s*\([A-Za-z\-]+\)人名.*$', '', t)
    t = re.sub(r'\s*n\.\s*（[^）]+）[^；;]*（人名）.*$', '', t)
    t = re.sub(r'\s*（人名）.*$', '', t)
    t = t.strip(' ；;,')
    return t

def main():
    raw = json.loads(SRC.read_text(encoding='utf-8'))
    curated = []
    seen = set()
    removed = []

    for item in raw:
        w = (item.get('word') or '').strip()
        w = FORCE_LOWER.get(w, w)
        low = w.lower()
        if not w or low in EXCLUDE:
            removed.append(w)
            continue
        if low in seen:
            continue
        trans = clean_translation(item.get('translation', ''))
        if not trans:
            removed.append(w)
            continue
        seen.add(low)
        curated.append({'word': w, 'translation': trans})

    curated.sort(key=lambda x: x['word'].lower())
    SRC.write_text(json.dumps(curated, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Original: {len(raw)} -> Curated: {len(curated)} (removed {len(raw) - len(curated)})')
    print('First 20 curated:', [x['word'] for x in curated[:20]])
    print('Sample removed:', sorted(set(removed))[:40])

if __name__ == '__main__':
    main()
