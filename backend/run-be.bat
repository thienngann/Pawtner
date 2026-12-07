rmdir /s /q out 2>nul
mkdir out
javac -encoding UTF-8 -d out src\main\java\pawtner\PawtnerApplication.java src\main\java\pawtner\shared\http\HttpSupport.java src\main\java\pawtner\features\feed\model\PostItem.java src\main\java\pawtner\features\feed\model\CommentItem.java src\main\java\pawtner\features\feed\store\FeedStore.java src\main\java\pawtner\features\feed\api\PostApiHandler.java
java -cp out pawtner.PawtnerApplication