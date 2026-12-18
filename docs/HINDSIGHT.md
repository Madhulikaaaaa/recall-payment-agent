# How Recall Uses Hindsight

## Why Does Recall Need Memory?

A shopkeeper who sells goods on credit deals with many customers who promise to pay on different dates. Without memory, an AI system may treat every conversation as a new one. It may forget previous promises, missed payments, partial payments and which follow-up methods worked.

For example, if a customer promises to pay ₹50,000 but does not pay on the promised date, a normal AI might simply accept another promise. It would not know that the customer had already missed an earlier deadline.

Hindsight helps Recall maintain customer history and use it when preparing payment follow-ups. This makes suggestions more relevant to each customer's past behaviour instead of sending everyone the same reminder.

## How Recall Uses Retain, Recall and Reflect

### 1. Retain – Saving information

Retain is used whenever an important customer event is recorded. Recall uses `Memory.retain()` to save promises, replies, payments and sent messages into Hindsight.

Each memory contains relevant details such as the customer ID, invoice ID, event type, amount and promised date. Customer-specific tags ensure that different customers' histories do not get mixed.

**Example:** When a customer promises to pay ₹50,000 by a particular date, Recall records that promise so it can be used in future follow-ups.

### 2. Recall – Finding relevant information

Recall retrieves previously stored information when it is needed. The `Memory.recall()` method searches Hindsight for relevant customer memories, such as previous promises, payments, replies and missed deadlines.

These memories can be passed along with the analysis to Groq, which uses them to prepare a payment suggestion.

**Example:** If a customer has missed a payment promise, Recall can retrieve that earlier event before preparing the next reminder. This helps the system avoid treating the customer as someone making a promise for the first time.

### How Customer and Shop Memories Are Separated

Recall uses one Hindsight memory bank for the business, but memories are tagged separately for each customer using a customer-specific ID. This prevents one customer's payment history from getting mixed up with another customer's information.

Shop-level learning is stored separately using tags such as `lessons:<shop>` and `style:<writer>`. Shop-level memories contain information about successful payment approaches and writing preferences, rather than individual customer names.

This separation allows Recall to learn from the overall business while still keeping each customer's payment history distinct.

### 3. Reflect – Understanding the history

Reflect helps Recall analyse stored information and understand what it means for the next action.

The `Memory.analyse()` method analyses the customer's payment history, including missed promises, partial payments and approaches that previously led to payment.

The `Memory.recommend()` method provides a backup when Groq cannot generate the suggestion. Hindsight then creates the recommendation itself.

**Example:** If a customer repeatedly misses payment dates but has previously paid in instalments, the system can consider asking for a partial payment instead of simply accepting another full-payment promise.

## Fool Recall – Experiment

I tested the Fool Recall feature using three different excuses:

1. Friday pakka bhai.
2. Cheque deposit nahi hua abhi, bank mein processing chal rahi hai.
3. Ghar mein shaadi thi, isliye payment nahi kar paya.

The application displayed two responses: one without memory and another labelled Recall.

### Observations

- On the first interaction, both responses were almost identical.
- On the second interaction, the response without memory requested the full ₹50,000 again. Recall referred to the missed promise of 18 December and suggested paying ₹25,000 immediately, with the remaining amount by 3 January.
- On the third interaction, the response without memory again asked when the full ₹50,000 would be paid. Recall remembered both earlier missed promises and requested ₹25,000 immediately.

The Pakka Meter showed a status of Hawa and 0% of the promised money received within seven days.

**What I learned:** The comparison illustrates how customer history can influence payment suggestions. Without memory, the response focuses on the latest excuse. With memory, previous missed promises are considered.

**Important limitation:** The Fool Recall screen explicitly states that its displayed replies are written in advance. Therefore, this experiment demonstrates the application's scripted memory comparison, not live AI-generated responses from Hindsight. The README identifies Run live and suggestions marked Hindsight as the actual live-memory experiences.

### Screenshots

The following screenshots show the comparison between responses with and without memory.

**Excuse 2 – Cheque processing**

![Excuse 2 comparison](../fool-recall-excuse-2.png)

**Excuse 3 – Family wedding**

![Excuse 3 comparison](../fool-recall-excuse-3.png)


## Conclusion

Hindsight gives Recall the ability to retain customer events, retrieve relevant history and reflect on previous interactions. This helps Recall move beyond generic payment reminders and provide suggestions based on recorded customer history. It also keeps shop-level learning and individual customer memories separate.
