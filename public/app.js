export default function Home() {
  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #e0f2fe, #bae6fd, #f0f9ff)",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      padding: "20px",
      fontFamily: "Arial, sans-serif",
      textAlign: "center"
    }}>
      <div style={{
        background: "white",
        padding: "35px 25px",
        borderRadius: "22px",
        maxWidth: "450px",
        width: "100%",
        boxShadow: "0 10px 35px rgba(0,0,0,0.12)"
      }}>
        <div style={{ fontSize: "55px" }}>🚧</div>

        <h2 style={{ color: "#0284c7" }}>
          📢 বিশেষ ঘোষণা
        </h2>

        <div style={{
          height: "4px",
          width: "65px",
          background: "#38bdf8",
          margin: "15px auto",
          borderRadius: "10px"
        }} />

        <p style={{ color: "#334155", lineHeight: "1.9" }}>
          আমাদের ওয়েবসাইটটি বর্তমানে Development-এর কাজ চলমান রয়েছে।
        </p>

        <p style={{ color: "#334155", lineHeight: "1.9" }}>
          খুব শীঘ্রই আবারও নতুনভাবে চালু (Launch) হতে যাচ্ছে।
          নতুন কিছু ফিচার ও সুন্দর অভিজ্ঞতা নিয়ে আমরা ফিরে আসছি।
        </p>

        <p style={{ color: "#64748b", lineHeight: "1.8" }}>
          সাময়িক অসুবিধার জন্য আন্তরিকভাবে দুঃখিত।
        </p>

        <h3 style={{ color: "#0284c7" }}>
          ❤️ আমাদের সাথেই থাকুন।
        </h3>

        <div style={{
          marginTop: "25px",
          background: "#e0f2fe",
          color: "#0369a1",
          padding: "13px",
          borderRadius: "12px",
          fontWeight: "bold",
          letterSpacing: "2px"
        }}>
          COMING SOON... 🚀
        </div>
      </div>
    </div>
  );
}
