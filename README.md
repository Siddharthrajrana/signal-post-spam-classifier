# Signal Post | SMS spam classifier

A static NLP demo that classifies short English messages as spam or legitimate.
Open [index.html](index.html) in a browser. No server, API key, installation or
internet connection is needed. The app neither sends nor stores message text.

Compare **Coffee invite** with **Coffee voucher**. Both include "free" but their
other words change the verdict. Edit either message and press Ctrl/Cmd + Enter.
Gold fills from the left to the spam score; silver fills the remaining distance
from the right. The white line marks the 50% cutoff. With reduced motion
enabled, the meter jumps directly to its final state.
The result shows the four strongest feature weights by magnitude. A plus sign
pushes the prediction toward spam; a minus sign pushes it toward legitimate.
Expand **How this score was calculated** for the bias and combined weight of all
matched terms. **Benchmark** compares aggregate results against always predicting
legitimate on the same classified messages. Training exports the counts with
the weights so the dashboard updates when the model is rebuilt.

## How it works

- `classifier.js` normalizes case, links, amounts and numbers, then builds a binary
  bag of words. Repeating a word does not multiply its weight.
- `train.js` fits L2-regularized logistic regression with batch gradient descent
  in Node.js. Only terms appearing in at least three training messages are kept.
- `model.js` contains the learned weights and intercept, not the raw messages.
  The browser applies a sigmoid to the intercept plus matched weights. Scores
  of at least 0.5 predict spam. No recognized terms means no prediction.

## Evaluation

The training script deduplicates normalized word sets and uses a deterministic
SHA-256 split before vocabulary selection. It trains on 4,052 corpus messages
plus 18 hand-written short spam examples. The evaluation split was also used
to check model revisions, so these are development results, not an independent audit.

| Held-out result | Messages |
| --- | ---: |
| Correctly flagged spam | 105 |
| Correctly identified legitimate | 913 |
| False positives | 1 |
| Missed spam | 14 |
| No prediction | 1 |

Of 1,034 messages, 1,033 received a prediction. Accuracy was **98.55%**,
spam precision **99.06%**, recall **88.24%** and F1 **93.33%** among
classified messages. The historical corpus
does not represent every language, modern scam or regional texting style.
The model ignores word order and sender identity. A low score does not mean
a link is safe, and the score is not a calibrated probability.

## Reproduce

Use Node.js 20 or newer. No npm dependencies are needed.
Download and extract the [UCI dataset](https://archive.ics.uci.edu/static/public/228/sms+spam+collection.zip)
outside this project. From this directory:

```powershell
node train.js "C:\data\SMSSpamCollection"
node --test classifier.test.js
```

Training replaces `model.js` and prints the confusion counts. To publish,
upload this directory's contents to the root of a GitHub repository, then
choose **Settings > Pages > Deploy from a branch > main > / (root)**.

## Data credit

Almeida, T. & Hidalgo, J. (2011). [SMS Spam Collection](https://doi.org/10.24432/C5CC84).
UCI Machine Learning Repository, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The corpus was normalized, deduplicated and supplemented as described above.
