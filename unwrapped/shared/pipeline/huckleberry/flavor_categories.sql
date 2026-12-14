-- Parameters: inclusive start and exclusive end, both ISO 8601 timestamps.
-- A category meal counts once even when it includes multiple foods from that category.
WITH taxonomy(category, recorded_name, food) AS (
    VALUES
        ('fruit', 'apple', 'apple'),
        ('fruit', 'avocado', 'avocado'),
        ('fruit', 'banana', 'banana'),
        ('fruit', 'blackberry', 'blackberry'),
        ('fruit', 'blueberry', 'blueberry'),
        ('fruit', 'coconut', 'coconut'),
        ('fruit', 'lemon', 'lemon'),
        ('fruit', 'mango', 'mango'),
        ('fruit', 'peach', 'peach'),
        ('fruit', 'pear', 'pear'),
        ('fruit', 'plum', 'plum'),
        ('fruit', 'raspberry', 'raspberry'),
        ('fruit', 'strawberry', 'strawberry'),
        ('fruit', 'watermelon', 'watermelon'),
        ('vegetables', 'beet', 'beet'),
        ('vegetables', 'bell pepper', 'bell pepper'),
        ('vegetables', 'broccoli', 'broccoli'),
        ('vegetables', 'brussels sprout', 'brussels sprout'),
        ('vegetables', 'butternut squash', 'butternut squash'),
        ('vegetables', 'carrot', 'carrot'),
        ('vegetables', 'celery', 'celery'),
        ('vegetables', 'corn', 'corn'),
        ('vegetables', 'cucumber', 'cucumber'),
        ('vegetables', 'delicata squash', 'delicata squash'),
        ('vegetables', 'kale', 'kale'),
        ('vegetables', 'nori', 'nori'),
        ('vegetables', 'onion', 'onion'),
        ('vegetables', 'parsnip', 'parsnip'),
        ('vegetables', 'peas', 'peas'),
        ('vegetables', 'potato', 'potato'),
        ('vegetables', 'pumpkin', 'pumpkin'),
        ('vegetables', 'radish', 'radish'),
        ('vegetables', 'red pepper', 'red pepper'),
        ('vegetables', 'spinach', 'spinach'),
        ('vegetables', 'squash', 'squash'),
        ('vegetables', 'sweet potato', 'sweet potato'),
        ('vegetables', 'tomato', 'tomato'),
        ('vegetables', 'zucchini', 'zucchini'),
        ('grains', 'bread', 'bread'),
        ('grains', 'oat cereal', 'oats'),
        ('grains', 'oatmeal', 'oats'),
        ('grains', 'oats', 'oats'),
        ('grains', 'quinoa', 'quinoa'),
        ('grains', 'sorghum', 'sorghum'),
        ('grains', 'wheat', 'wheat'),
        ('protein', 'beef', 'beef'),
        ('protein', 'bison', 'bison'),
        ('protein', 'black bean', 'black bean'),
        ('protein', 'chicken', 'chicken'),
        ('protein', 'egg', 'egg'),
        ('protein', 'greek yogurt', 'yogurt'),
        ('protein', 'pinto beans', 'pinto beans'),
        ('protein', 'soybean', 'soybean'),
        ('protein', 'steak', 'steak'),
        ('protein', 'tofu', 'tofu'),
        ('protein', 'turkey', 'turkey'),
        ('protein', 'yogurt', 'yogurt'),
        ('seafood', 'salmon', 'salmon'),
        ('seafood', 'sardine', 'sardine'),
        ('seafood', 'shrimp', 'shrimp'),
        ('nutsAndSeeds', 'almond', 'almond'),
        ('nutsAndSeeds', 'almond butter', 'almond'),
        ('nutsAndSeeds', 'brazil nut', 'brazil nut'),
        ('nutsAndSeeds', 'cashew', 'cashew'),
        ('nutsAndSeeds', 'chia seed', 'chia seed'),
        ('nutsAndSeeds', 'flaxseed', 'flaxseed'),
        ('nutsAndSeeds', 'hazelnut', 'hazelnut'),
        ('nutsAndSeeds', 'peanut butter', 'peanut'),
        ('nutsAndSeeds', 'sesame', 'sesame'),
        ('herbsAndSpices', 'allspice', 'allspice'),
        ('herbsAndSpices', 'basil', 'basil'),
        ('herbsAndSpices', 'chives', 'chives'),
        ('herbsAndSpices', 'cinnamon', 'cinnamon'),
        ('herbsAndSpices', 'cloves', 'cloves'),
        ('herbsAndSpices', 'coriander', 'coriander'),
        ('herbsAndSpices', 'cumin', 'cumin'),
        ('herbsAndSpices', 'garlic', 'garlic'),
        ('herbsAndSpices', 'ginger', 'ginger'),
        ('herbsAndSpices', 'nutmeg', 'nutmeg'),
        ('herbsAndSpices', 'oregano', 'oregano'),
        ('herbsAndSpices', 'paprika', 'paprika'),
        ('herbsAndSpices', 'parsley', 'parsley')
), classified AS (
    SELECT DISTINCT taxonomy.category, taxonomy.food, f.feeding_event_id AS meal
    FROM food_events f
    JOIN taxonomy ON lower(trim(f.food_name)) = taxonomy.recorded_name
    WHERE f.started_at >= CAST(? AS TIMESTAMPTZ)
      AND f.started_at < CAST(? AS TIMESTAMPTZ)
      AND f.feeding_event_id IS NOT NULL
), category_totals AS (
    SELECT category, count(DISTINCT meal) AS category_meals
    FROM classified
    GROUP BY category
), food_totals AS (
    SELECT category, food, count(*) AS food_meals
    FROM classified
    GROUP BY category, food
)
SELECT category, category_meals, food, food_meals
FROM food_totals
JOIN category_totals USING (category)
QUALIFY row_number() OVER (PARTITION BY category ORDER BY food_meals DESC, food) <= 8
ORDER BY category, food_meals DESC, food;
