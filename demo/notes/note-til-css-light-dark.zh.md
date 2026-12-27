一行 light-dark() 替掉了我一半的深色模式样式。最好的重构，是发现那些活本来就不用干。

```css
:root {
	--color-brand: light-dark(#0066cc, #4d9fff);
}
```
